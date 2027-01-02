document.querySelectorAll('.page-content h2, .page-content h3, .page-content h4, .page-content h5, .page-content h6').forEach(heading => {
  // Prefer an explicit documentation anchor over an automatically generated ID.
  const id = heading.querySelector('a[name]')?.getAttribute('name') || heading.id;
  if (!id) return;

  const link = document.createElement('a');
  link.className = 'heading-link';
  link.href = '#' + encodeURIComponent(id);
  link.setAttribute('aria-label', 'Link to ' + heading.textContent.trim());
  // A named child link otherwise contributes its label to the heading name.
  if (!heading.hasAttribute('aria-label') && !heading.hasAttribute('aria-labelledby')) {
    heading.setAttribute('aria-label', heading.textContent.trim());
  }
  heading.prepend(link);
});
