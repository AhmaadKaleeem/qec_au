// Plays the photo animation one time, when the photo comes into view.
const photo = document.getElementById('makerPhoto');

// Without this class the photo and the boxes are visible and still.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  photo.classList.add('is-waiting');
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
      photo.classList.add('is-playing');
      observer.disconnect();
    }
  }, { threshold: .4 });
  observer.observe(photo);
}
