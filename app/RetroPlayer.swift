// Retro Player: a Mac app that shows the Retro Player in its own window and steers Spotify
// through a small bridge that runs inside Spotify (Spicetify).
import Cocoa
import WebKit
import Network

let BRIDGE_PORT: UInt16 = 48390

// MARK: - The connection to Spotify: a WebSocket on this Mac only, opened by the bridge

final class Hub {
    private var listener: NWListener?
    private var conn: NWConnection?
    private let key: String
    var onMessage: ((String) -> Void)?
    var onStatus: ((Bool) -> Void)?
    var onError: ((String) -> Void)?
    private(set) var connected = false

    init(key: String) { self.key = key }

    func start() {
        let ws = NWProtocolWebSocket.Options()
        ws.autoReplyPing = true
        ws.maximumMessageSize = 32 * 1024 * 1024
        let wanted = "rp-" + key
        ws.setClientRequestHandler(DispatchQueue.main) { subprotocols, _ in
            if subprotocols.contains(wanted) {
                return NWProtocolWebSocket.Response(status: .accept, subprotocol: wanted)
            }
            return NWProtocolWebSocket.Response(status: .reject, subprotocol: nil)
        }
        let params = NWParameters.tcp
        params.allowLocalEndpointReuse = true
        params.requiredInterfaceType = .loopback
        params.defaultProtocolStack.applicationProtocols.insert(ws, at: 0)
        do {
            let l = try NWListener(using: params, on: NWEndpoint.Port(rawValue: BRIDGE_PORT)!)
            l.newConnectionHandler = { [weak self] c in self?.accept(c) }
            l.stateUpdateHandler = { [weak self] state in
                if case .failed(let err) = state {
                    self?.onError?("The Spotify connection could not start: \(err)")
                    self?.listener?.cancel(); self?.listener = nil
                    DispatchQueue.main.asyncAfter(deadline: .now() + 3) { self?.start() }
                }
            }
            l.start(queue: .main)
            listener = l
        } catch {
            onError?("The Spotify connection could not start: \(error)")
        }
    }

    private func accept(_ c: NWConnection) {
        conn?.cancel()
        conn = c
        c.stateUpdateHandler = { [weak self, weak c] state in
            guard let self = self, let c = c else { return }
            switch state {
            case .ready:
                if self.conn === c { self.setConnected(true) }
            case .failed, .cancelled:
                if self.conn === c { self.conn = nil; self.setConnected(false) }
            default: break
            }
        }
        c.start(queue: .main)
        receive(c)
    }

    private func setConnected(_ on: Bool) {
        if connected == on { return }
        connected = on
        onStatus?(on)
    }

    private func receive(_ c: NWConnection) {
        c.receiveMessage { [weak self, weak c] data, _, _, error in
            guard let self = self, let c = c else { return }
            if let data = data, !data.isEmpty, let text = String(data: data, encoding: .utf8) {
                self.onMessage?(text)
            }
            if error == nil { self.receive(c) } else if self.conn === c { c.cancel() }
        }
    }

    func send(_ text: String) {
        guard let c = conn else { return }
        let meta = NWProtocolWebSocket.Metadata(opcode: .text)
        let ctx = NWConnection.ContentContext(identifier: "text", metadata: [meta])
        c.send(content: text.data(using: .utf8), contentContext: ctx, isComplete: true, completion: .contentProcessed { _ in })
    }
}

// MARK: - The bridge file inside Spotify's Spicetify folder

enum Bridge {
    static var folder: URL { FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent(".config/spicetify") }
    static var file: URL { folder.appendingPathComponent("Extensions/retrobridge.js") }
    static var config: URL { folder.appendingPathComponent("config-xpui.ini") }

    static func key() -> String {
        let d = UserDefaults.standard
        if let k = d.string(forKey: "bridgeKey"), k.count >= 24 { return k }
        var bytes = [UInt8](repeating: 0, count: 18)
        _ = SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes)
        let k = bytes.map { String(format: "%02x", $0) }.joined()
        d.set(k, forKey: "bridgeKey")
        return k
    }

    /// Writes the bridge with this app's key. Returns nil when it is in place, or what is wrong.
    @discardableResult
    static func write(key: String) -> String? {
        guard let tplURL = Bundle.main.url(forResource: "retrobridge.template", withExtension: "js"),
              let tpl = try? String(contentsOf: tplURL, encoding: .utf8) else { return "The bridge is missing from the app." }
        let text = tpl.replacingOccurrences(of: "__PORT__", with: String(BRIDGE_PORT)).replacingOccurrences(of: "__KEY__", with: key)
        let dir = file.deletingLastPathComponent()
        guard FileManager.default.fileExists(atPath: dir.path) else { return "Spicetify's folder was not found (~/.config/spicetify)." }
        if let old = try? String(contentsOf: file, encoding: .utf8), old == text { return nil }
        do { try text.write(to: file, atomically: true, encoding: .utf8) } catch { return "The bridge could not be written: \(error.localizedDescription)" }
        return nil
    }

    static func isListed() -> Bool {
        guard let ini = try? String(contentsOf: config, encoding: .utf8) else { return false }
        for line in ini.split(separator: "\n") where line.trimmingCharacters(in: .whitespaces).hasPrefix("extensions") {
            if line.contains("retrobridge.js") { return true }
        }
        return false
    }

    /// Adds the bridge to Spicetify and restarts Spotify with it. Runs in the background.
    static func setUp(done: @escaping (Bool, String) -> Void) {
        let listed = isListed()
        let script = """
        export PATH="$HOME/.spicetify:$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
        command -v spicetify >/dev/null 2>&1 || { echo "spicetify was not found"; exit 3; }
        \(listed ? "" : "spicetify config extensions retrobridge.js || exit 4")
        osascript -e 'quit app "Spotify"' >/dev/null 2>&1; sleep 3
        spicetify apply -n 2>&1 | tail -n 4
        status=${PIPESTATUS[0]:-0}
        open -a Spotify
        exit $status
        """
        DispatchQueue.global(qos: .userInitiated).async {
            let p = Process()
            p.executableURL = URL(fileURLWithPath: "/bin/bash")
            p.arguments = ["-lc", script]
            let pipe = Pipe(); p.standardOutput = pipe; p.standardError = pipe
            var out = ""
            do {
                try p.run(); p.waitUntilExit()
                out = String(data: pipe.fileHandleForReading.readDataToEndOfFile(), encoding: .utf8) ?? ""
            } catch { out = error.localizedDescription }
            let ok = p.terminationStatus == 0
            DispatchQueue.main.async { done(ok, out.trimmingCharacters(in: .whitespacesAndNewlines)) }
        }
    }
}

// MARK: - Window and web view

final class PlayerWindow: NSWindow {
    override var canBecomeKey: Bool { true }
    override var canBecomeMain: Bool { true }
}

final class PlayerWebView: WKWebView {
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
}

final class AppDelegate: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate, NSWindowDelegate, NSMenuDelegate {
    var window: PlayerWindow!
    var web: PlayerWebView!
    var hub: Hub!
    var statusItem: NSStatusItem!
    var key = ""
    var pageReady = false
    var lastError: String?
    var settingUp = false
    let defaults = UserDefaults.standard

    var onTop: Bool {
        get { defaults.object(forKey: "onTop") as? Bool ?? true }
        set { defaults.set(newValue, forKey: "onTop"); applyLevel() }
    }

    func applicationDidFinishLaunching(_ note: Notification) {
        buildMainMenu()
        key = Bridge.key()
        if let err = Bridge.write(key: key) { lastError = err }

        window = PlayerWindow(contentRect: NSRect(x: 200, y: 400, width: 600, height: 260), styleMask: [.borderless], backing: .buffered, defer: false)
        window.isOpaque = false
        window.backgroundColor = .clear
        window.hasShadow = true
        window.isReleasedWhenClosed = false
        window.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
        window.delegate = self
        window.alphaValue = 0
        applyLevel()

        let config = WKWebViewConfiguration()
        let ucc = WKUserContentController()
        ucc.add(self, name: "native")
        let saved = defaults.string(forKey: "settings") ?? ""
        let savedJS = saved.isEmpty ? "null" : jsString(saved)
        let version = (Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String) ?? "dev"
        let boot = "window.__RP_APP={version:\(jsString(version))};try{var s=\(savedJS);if(s)localStorage.setItem('retroplayer',s);}catch(e){}"
        ucc.addUserScript(WKUserScript(source: boot, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        config.userContentController = ucc
        config.preferences.setValue(true, forKey: "developerExtrasEnabled")

        let holder = NSView(frame: window.contentView!.bounds)
        holder.wantsLayer = true
        holder.layer?.cornerRadius = 7
        holder.layer?.masksToBounds = true
        holder.autoresizingMask = [.width, .height]
        web = PlayerWebView(frame: holder.bounds, configuration: config)
        web.setValue(false, forKey: "drawsBackground")
        web.autoresizingMask = [.width, .height]
        web.navigationDelegate = self
        holder.addSubview(web)
        window.contentView = holder

        hub = Hub(key: key)
        hub.onMessage = { [weak self] text in self?.toPage("__native.bridge(\(text))") }
        hub.onStatus = { [weak self] on in self?.toPage("__native.status(\(on))"); self?.refreshMenu() }
        hub.onError = { [weak self] err in self?.lastError = err; self?.refreshMenu() }
        hub.start()

        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        if let b = statusItem.button {
            b.image = NSImage(systemSymbolName: "recordingtape", accessibilityDescription: "Retro Player")
            b.image?.isTemplate = true
        }
        let menu = NSMenu(); menu.delegate = self
        statusItem.menu = menu
        refreshMenu()

        NotificationCenter.default.addObserver(self, selector: #selector(screensChanged), name: NSApplication.didChangeScreenParametersNotification, object: nil)

        if let index = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "web") {
            web.loadFileURL(index, allowingReadAccessTo: index.deletingLastPathComponent())
        }
    }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        showPlayer(); return true
    }

    // MARK: messages from the page

    func userContentController(_ ucc: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let m = message.body as? [String: Any], let t = m["t"] as? String else { return }
        switch t {
        case "ready":
            pageReady = true
            pushFrame()
            toPage("__native.status(\(hub.connected))")
            if defaults.object(forKey: "visible") as? Bool ?? true { toPage("__native.show()") }
        case "bridge":
            if let s = m["m"] as? String { hub.send(s) }
        case "move":
            if let x = num(m["x"]), let y = num(m["y"]) { moveTo(x: x, y: y) }
        case "resize":
            if let w = num(m["w"]), let h = num(m["h"]) { resizeTo(w: w, h: h) }
        case "reveal":
            reveal()
        case "hide":
            conceal()
        case "settings":
            if let v = m["v"] as? String { defaults.set(v, forKey: "settings") }
        case "dragStart":
            beginDrag(snap: num(m["snap"]) ?? 24, gap: num(m["gap"]) ?? 8)
        default: break
        }
    }

    func num(_ v: Any?) -> CGFloat? {
        if let d = v as? Double { return CGFloat(d) }
        if let i = v as? Int { return CGFloat(i) }
        if let n = v as? NSNumber { return CGFloat(truncating: n) }
        return nil
    }

    // web coordinates: from the top left of the main screen, y down. AppKit: from the bottom left, y up.
    var mainHeight: CGFloat { NSScreen.screens.first?.frame.height ?? 900 }

    func moveTo(x: CGFloat, y: CGFloat) {
        let f = window.frame
        window.setFrameOrigin(NSPoint(x: x, y: mainHeight - y - f.height))
    }

    func resizeTo(w: CGFloat, h: CGFloat) {
        let f = window.frame
        let top = f.maxY
        window.setFrame(NSRect(x: f.minX, y: top - h, width: w, height: h), display: true, animate: false)
        window.invalidateShadow()
    }

    // MARK: dragging: the window follows the pointer directly, and snaps to screen edges

    var dragMonitor: Any?
    var dragMouse0 = NSPoint.zero, dragOrigin0 = NSPoint.zero
    var snapDist: CGFloat = 24, edgeGap: CGFloat = 8

    func beginDrag(snap: CGFloat, gap: CGFloat) {
        guard dragMonitor == nil else { return }
        guard NSEvent.pressedMouseButtons & 1 == 1 else { toPage("__native.dragEnd()"); return }
        snapDist = snap; edgeGap = gap
        dragMouse0 = NSEvent.mouseLocation
        dragOrigin0 = window.frame.origin
        dragMonitor = NSEvent.addLocalMonitorForEvents(matching: [.leftMouseDragged, .leftMouseUp]) { [weak self] e in
            guard let self = self else { return e }
            if e.type == .leftMouseUp { self.endDrag() } else { self.followPointer() }
            return e
        }
    }

    func snapAxis(_ pos: CGFloat, _ size: CGFloat, _ lo: CGFloat, _ hi: CGFloat) -> CGFloat {
        if abs(pos - (lo + edgeGap)) <= snapDist { return lo + edgeGap }
        if abs(hi - edgeGap - (pos + size)) <= snapDist { return hi - edgeGap - size }
        return pos
    }

    func followPointer() {
        let m = NSEvent.mouseLocation
        var o = NSPoint(x: dragOrigin0.x + m.x - dragMouse0.x, y: dragOrigin0.y + m.y - dragMouse0.y)
        let size = window.frame.size
        if let scr = NSScreen.screens.first(where: { $0.frame.contains(m) }) ?? window.screen {
            let v = scr.visibleFrame
            o.x = snapAxis(o.x, size.width, v.minX, v.maxX)
            o.y = snapAxis(o.y, size.height, v.minY, v.maxY)
        }
        window.setFrameOrigin(NSPoint(x: o.x.rounded(), y: o.y.rounded()))
    }

    func endDrag() {
        if let mon = dragMonitor { NSEvent.removeMonitor(mon) }
        dragMonitor = nil
        pushFrame()
        toPage("__native.dragEnd()")
    }

    func pushFrame() {
        guard pageReady else { return }
        let f = window.frame
        let scr = window.screen ?? NSScreen.main ?? NSScreen.screens.first
        let v = scr?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 875)
        let s = scr?.frame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
        let H = mainHeight
        let js = "__native.frame({x:\(Int(f.minX)),y:\(Int(H - f.maxY)),w:\(Int(f.width)),h:\(Int(f.height)),ax:\(Int(v.minX)),ay:\(Int(H - v.maxY)),aw:\(Int(v.width)),ah:\(Int(v.height)),sw:\(Int(s.width)),sh:\(Int(s.height))})"
        toPage(js)
    }

    func windowDidMove(_ notification: Notification) { pushFrame() }
    func windowDidResize(_ notification: Notification) { pushFrame() }
    func windowDidChangeScreen(_ notification: Notification) { pushFrame() }
    @objc func screensChanged() { pushFrame() }

    // MARK: showing and hiding, with a short fade so nothing pops

    func reveal() {
        defaults.set(true, forKey: "visible")
        if window.isVisible && window.alphaValue > 0.99 { return }
        if !window.isVisible { window.alphaValue = 0; window.orderFrontRegardless() }
        window.invalidateShadow()
        NSAnimationContext.runAnimationGroup { ctx in
            ctx.duration = 0.18
            ctx.timingFunction = CAMediaTimingFunction(name: .easeOut)
            window.animator().alphaValue = 1
        }
        refreshMenu()
    }

    func conceal() {
        defaults.set(false, forKey: "visible")
        NSAnimationContext.runAnimationGroup({ ctx in
            ctx.duration = 0.15
            ctx.timingFunction = CAMediaTimingFunction(name: .easeIn)
            window.animator().alphaValue = 0
        }, completionHandler: { [weak self] in
            guard let self = self else { return }
            if self.window.alphaValue < 0.01 { self.window.orderOut(nil) }
            self.refreshMenu()
        })
    }

    @objc func showPlayer() {
        NSApp.activate(ignoringOtherApps: true)
        toPage("__native.show()")
    }

    @objc func hidePlayer() { toPage("__native.hide()") }

    @objc func toggleOnTop() { onTop.toggle(); refreshMenu() }

    func applyLevel() { window?.level = onTop ? .floating : .normal }

    @objc func setUpBridge() {
        if settingUp { return }
        if let err = Bridge.write(key: key) { alert("Could not set up the Spotify bridge", err); return }
        settingUp = true; refreshMenu()
        Bridge.setUp { [weak self] ok, out in
            guard let self = self else { return }
            self.settingUp = false; self.refreshMenu()
            if !ok { self.alert("Spotify bridge setup did not finish", out.isEmpty ? "Spicetify reported an error." : out) }
        }
    }

    @objc func openInspector() {
        // the page can be inspected from Safari's Develop menu; this just reloads it
        web.reload()
    }

    @objc func quit() { NSApp.terminate(nil) }

    // MARK: menus

    func menuWillOpen(_ menu: NSMenu) { refreshMenu() }

    func refreshMenu() {
        guard let menu = statusItem?.menu else { return }
        menu.removeAllItems()
        let visible = window?.isVisible == true && (window?.alphaValue ?? 0) > 0.5
        menu.addItem(item(visible ? "Hide Retro Player" : "Show Retro Player", visible ? #selector(hidePlayer) : #selector(showPlayer)))
        let top = item("Keep on Top", #selector(toggleOnTop)); top.state = onTop ? .on : .off
        menu.addItem(top)
        menu.addItem(.separator())
        let state: String
        if hub?.connected == true { state = "Spotify: connected" }
        else if !Bridge.isListed() { state = "Spotify: bridge not set up yet" }
        else { state = "Spotify: waiting for Spotify" }
        let s = NSMenuItem(title: state, action: nil, keyEquivalent: ""); s.isEnabled = false
        menu.addItem(s)
        if let err = lastError {
            let e = NSMenuItem(title: err, action: nil, keyEquivalent: ""); e.isEnabled = false
            menu.addItem(e)
        }
        menu.addItem(item(settingUp ? "Setting up the Spotify bridge…" : "Set Up Spotify Bridge (restarts Spotify)", settingUp ? nil : #selector(setUpBridge)))
        menu.addItem(.separator())
        menu.addItem(item("Reload Player", #selector(openInspector)))
        menu.addItem(item("Quit Retro Player", #selector(quit), key: "q"))
    }

    func item(_ title: String, _ action: Selector?, key: String = "") -> NSMenuItem {
        let i = NSMenuItem(title: title, action: action, keyEquivalent: key)
        i.target = self
        i.isEnabled = action != nil
        return i
    }

    func buildMainMenu() {
        let main = NSMenu()
        let appItem = NSMenuItem(); main.addItem(appItem)
        let appMenu = NSMenu()
        appMenu.addItem(NSMenuItem(title: "Hide Retro Player", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h"))
        appMenu.addItem(.separator())
        appMenu.addItem(NSMenuItem(title: "Quit Retro Player", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q"))
        appItem.submenu = appMenu
        NSApp.mainMenu = main
    }

    func alert(_ title: String, _ text: String) {
        let a = NSAlert(); a.messageText = title; a.informativeText = text; a.alertStyle = .warning
        NSApp.activate(ignoringOtherApps: true); a.runModal()
    }

    // MARK: helpers

    func toPage(_ js: String) {
        guard web != nil else { return }
        web.evaluateJavaScript(js, completionHandler: nil)
    }

    func jsString(_ s: String) -> String {
        let data = try? JSONSerialization.data(withJSONObject: [s], options: [])
        let arr = data.flatMap { String(data: $0, encoding: .utf8) } ?? "[\"\"]"
        return String(arr.dropFirst().dropLast())
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {}
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.run()
