// Retro Player: this app only gives Retro Player its icon in Spotify's top bar.
// The extension catches clicks on the icon; if Spotify still opens this page,
// it toggles the player (unless the click already did) and goes back.
function render() {
  const React = Spicetify.React;
  React.useEffect(() => {
    try { if (window.__retro) window.__retro.iconToggle(); } catch (e) {}
    const H = Spicetify.Platform.History;
    const t = setTimeout(() => { try { H.goBack(); } catch (e) { H.push("/"); } }, 0);
    return () => clearTimeout(t);
  }, []);
  return React.createElement("div", { style: { padding: "32px", color: "var(--spice-subtext, #b3b3b3)" } },
    window.__retro ? "Retro Player toggled." : "The Retro Player extension is not loaded.");
}
