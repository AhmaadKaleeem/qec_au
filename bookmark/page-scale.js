/** The size that keeps the panel the same on the screen when the student zooms the page. */
export function pageScale({ devicePixelRatio, innerWidth, innerHeight, outerWidth, outerHeight }) {
  const widthZoom = outerWidth / innerWidth;
  const isFullScreen = Math.abs(widthZoom - outerHeight / innerHeight) < 0.005;
  // A side bar makes the page narrow, so the height is a second measure. Browser bars take about 80px of it.
  const zoom = isFullScreen ? widthZoom : Math.min(widthZoom, (outerHeight - 80) / innerHeight);
  // Windows display scales are steps of 25%. The rest of devicePixelRatio is the page zoom.
  const displayScale = Math.max(1, Math.round(devicePixelRatio / zoom * 4) / 4);
  return displayScale / devicePixelRatio;
}
