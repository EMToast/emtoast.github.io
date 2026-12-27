(function () {
	'use strict';

	const script = document.currentScript;
	let config;

	try {
		config = JSON.parse(script.getAttribute('data-config'));
	} catch (error) {
		console.error('Simple Lightbox Gallery: invalid configuration.', error);
		return;
	}

	if (!config || typeof VenoBox === 'undefined') {
		return;
	}

	const { venobox: options, controls, labels } = config;
	const groups = new Map();
	const links = Array.from(document.querySelectorAll(options.selector)).filter(link => {
		return link.hasAttribute('href') && !link.closest('figcaption') && link.querySelector('img');
	});

	if (!links.length) {
		return;
	}

	// Respect explicit groups and fill in missing metadata for custom gallery markup.
	for (const link of links) {
		const gallery = link.closest('.gallery') || link.closest('.gallery-wrapper') || document;
		if (!groups.has(gallery)) {
			const publishedGroup = gallery.querySelector('.gallery__item a[data-gall^="galleryGroup-"]');
			groups.set(gallery, publishedGroup?.dataset.gall || 'slg-group-' + (groups.size + 1));
		}

		if (!link.dataset.gall) {
			link.dataset.gall = config.separate === false ? 'galleryGroup' : groups.get(gallery);
		}

		if (config.captions === false) {
			link.removeAttribute('data-title');
		} else if (config.captions && !link.hasAttribute('data-title')) {
			const caption = link.closest('.gallery__item').querySelector('figcaption');
			if (caption) {
				link.dataset.title = caption.innerHTML.trim();
			}
		}

		link.setAttribute('aria-haspopup', 'dialog');
		link.setAttribute('data-slg-image', '');
		if (
			!link.querySelector('img').alt.trim() &&
			!link.textContent.trim() &&
			!link.hasAttribute('aria-label') &&
			!link.hasAttribute('aria-labelledby')
		) {
			link.setAttribute('aria-label', link.title || labels.imageAltFallback);
		}
	}

	options.selector = '[data-slg-image]';
	let opener = null;

	function labelControl(button, title) {
		if (!button) {
			return;
		}

		button.setAttribute('aria-label', title);
		if (button.classList.contains('vbox-hidden')) {
			button.setAttribute('aria-hidden', 'true');
			button.tabIndex = -1;
		} else {
			button.removeAttribute('aria-hidden');
			button.removeAttribute('tabindex');
		}
	}

	function configureSharing(dialog) {
		const share = dialog.querySelector('.vbox-share-mobile');
		const download = dialog.querySelector('.vbox-share a[download]');
		const copy = dialog.querySelector('.vbox-share-copy');
		const container = dialog.querySelector('.vbox-share');

		if (share) {
			if (controls.share && typeof navigator.share === 'function') {
				share.setAttribute('aria-label', labels.share);
			} else {
				share.remove();
			}
		}

		if (download) {
			if (controls.download) {
				download.setAttribute('aria-label', labels.download);
				download.setAttribute('rel', 'noopener');
			} else {
				download.remove();
			}
		}

		if (copy) {
			if (controls.copyLink && typeof navigator.clipboard?.writeText === 'function') {
				copy.setAttribute('aria-label', labels.copyLink);
			} else {
				(copy.closest('.vbox-tooltip') || copy).remove();
			}
		}

		if (container) {
			container.classList.toggle('vbox-hidden', !container.children.length);
		}
	}

	function enhanceLightbox(item) {
		const dialog = document.querySelector('.vbox-overlay');
		if (!opener || !dialog) {
			return;
		}

		dialog.setAttribute('role', 'dialog');
		dialog.setAttribute('aria-modal', 'true');
		dialog.setAttribute('aria-label', labels.dialog);
		labelControl(dialog.querySelector('.vbox-close'), labels.close);
		labelControl(dialog.querySelector('.vbox-prev'), labels.previous);
		labelControl(dialog.querySelector('.vbox-next'), labels.next);

		const counter = dialog.querySelector('.vbox-num');
		if (counter) {
			const match = counter.textContent.match(/^\s*(\d+)\s*\/\s*(\d+)\s*$/);
			if (match) {
				counter.textContent = match[1] + labels.counterSeparator + match[2];
			}
			counter.setAttribute('aria-live', 'polite');
		}

		const preloader = dialog.querySelector('.vbox-preloader');
		if (preloader) {
			preloader.setAttribute('role', 'status');
			preloader.setAttribute('aria-label', labels.loading);
		}

		// Different thumbnails may link to the same full-size file.
		const displayed = dialog.querySelector('.vbox-content img');
		if (displayed && item) {
			const thumbnail = item.querySelector('img');
			displayed.alt = thumbnail?.getAttribute('alt') ?? labels.imageAltFallback;
		}

		configureSharing(dialog);
	}

	function onKeydown(event) {
		if (!controls.keyboardNavigation && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
			event.stopImmediatePropagation();
		}
	}

	if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
		options.initialScale = 1;
		options.transitionSpeed = 0;
		options.navSpeed = 0;
		options.reducedMotion = true;
	}

	options.copiedLabel = labels.copied;
	options.focusItem = false;
	options.onPreOpen = function (item) {
		if (document.querySelector('.vbox-overlay')) {
			return false;
		}

		opener = item;
		document.addEventListener('keydown', onKeydown, true);
		queueMicrotask(() => enhanceLightbox(item));
		return true;
	};
	options.onPreClose = function () {
		const trigger = opener;
		opener = null;
		document.removeEventListener('keydown', onKeydown, true);
		if (trigger?.isConnected) {
			trigger.focus({ preventScroll: true });
		}
		return true;
	};
	options.onPostOpen = enhanceLightbox;
	options.onNavComplete = enhanceLightbox;
	options.onContentLoaded = function (content, item) {
		enhanceLightbox(item);
	};
	options.onImageError = function () {
		const message = document.createElement('div');
		message.className = 'slg-load-error';
		message.setAttribute('role', 'alert');
		message.textContent = labels.loadError;
		return message;
	};

	new VenoBox(options);
}());
