class MeetingGuide extends HTMLElement {
  private dispose?: () => void;

  connectedCallback() {
    this.dispose?.();
    const controller = new AbortController();
    const { signal } = controller;
    const disposers: Array<() => void> = [];
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let disposed = false;
    const comparison = this.querySelector<HTMLTableElement>('#meeting-comparison-table');
    const viewControls = this.querySelector<HTMLElement>('.meeting-comparison-views');
    if (comparison && viewControls) {
      const buttons = [...viewControls.querySelectorAll<HTMLButtonElement>('button[data-comparison-columns]')];
      const selectView = (button: HTMLButtonElement) => {
        const visible = new Set(button.dataset.comparisonColumns?.split(','));
        comparison.querySelectorAll<HTMLElement>('[data-comparison-column]').forEach((cell) => {
          cell.hidden = !visible.has(cell.dataset.comparisonColumn ?? '');
        });
        buttons.forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
        comparison.dataset.grouped = 'true';
        // Keep the same product rows in view while resetting horizontal position.
        const scroller = comparison.closest<HTMLElement>('.meeting-table-scroll');
        if (scroller) scroller.scrollLeft = 0;
      };
      buttons.forEach((button) => button.addEventListener('click', () => selectView(button), { signal }));
      if (buttons[0]) selectView(buttons[0]);
      viewControls.hidden = false;
    }
    const checkboxes = [...this.querySelectorAll<HTMLInputElement>('.meeting-checklist input')];
    const count = this.querySelector<HTMLOutputElement>('.meeting-check-count');
    checkboxes.forEach((input) =>
      input.addEventListener(
        'change',
        () => {
          if (count) count.value = `${checkboxes.filter((box) => box.checked).length} of ${checkboxes.length} reviewed`;
        },
        { signal },
      ),
    );

    this.querySelector<HTMLButtonElement>('[data-meeting-copy]')?.addEventListener(
      'click',
      async (event) => {
        const status = this.querySelector<HTMLElement>('.meeting-copy-status');
        const text = this.querySelector('.meeting-template code')?.textContent ?? '';
        const button = event.currentTarget as HTMLButtonElement;
        try {
          await navigator.clipboard.writeText(text);
          if (!disposed && status) status.textContent = button.dataset.copySuccess ?? 'Template copied.';
        } catch {
          if (!disposed && status) status.textContent = 'Select the template text and copy it manually.';
        }
      },
      { signal },
    );

    const links = [...this.querySelectorAll<HTMLAnchorElement>('.meeting-toc a')];
    const sections = links
      .map((link) => this.querySelector<HTMLElement>(link.hash))
      .filter((section): section is HTMLElement => !!section);
    const observer = new IntersectionObserver(
      (entries) => {
        const active = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (active)
          links.forEach((link) => {
            if (link.hash === `#${active.target.id}`) link.setAttribute('aria-current', 'location');
            else link.removeAttribute('aria-current');
          });
      },
      { rootMargin: '-15% 0px -55% 0px' },
    );
    sections.forEach((section) => observer.observe(section));

    const stopMotion = () => {
      disposers.splice(0).forEach((dispose) => dispose());
      delete this.dataset.motionReady;
    };
    reduced.addEventListener('change', stopMotion, { signal });
    if (!reduced.matches) {
      const loadMotion = () => {
        if (disposed || reduced.matches) return;
        void import('motion')
          .then(({ animate, inView, hover }) => {
            if (disposed || reduced.matches) return;
            const run = (
              element: Element,
              values: Parameters<typeof animate>[1],
              options: Parameters<typeof animate>[2],
            ) => {
              const animation = animate(element, values, options);
              disposers.push(() => animation.complete());
              return animation;
            };
            const compactMotion = () => matchMedia('(max-width:780px)').matches;
            // Trigger each item in view instead of delaying all ten from the first
            // row. Only paired siblings stagger, so the last item never waits.
            this.querySelectorAll('.meeting-quick-decisions>a').forEach((card, index) => {
              disposers.push(
                inView(
                  card,
                  () => {
                    run(
                      card,
                      { opacity: [0.85, 1], y: [compactMotion() ? 18 : 36, 0] },
                      {
                        duration: 0.65,
                        delay: matchMedia('(min-width:521px)').matches ? (index % 2) * 0.08 : 0,
                        ease: [0.16, 1, 0.3, 1],
                      },
                    );
                  },
                  { amount: 0.15 },
                ),
              );
            });
            this.querySelectorAll('.meeting-steps li').forEach((step) => {
              disposers.push(
                inView(
                  step,
                  () => {
                    run(
                      step,
                      { opacity: [0.85, 1], x: [compactMotion() ? 12 : 32, 0] },
                      { duration: 0.6, ease: [0.16, 1, 0.3, 1] },
                    );
                  },
                  { amount: 0.4 },
                ),
              );
            });
            const example = this.querySelector('.meeting-paired-example');
            if (example)
              disposers.push(
                inView(
                  example,
                  () => {
                    example.querySelectorAll('.meeting-pair-result').forEach((result) => {
                      run(
                        result,
                        { opacity: [0.85, 1], y: [compactMotion() ? 22 : 44, 0] },
                        { duration: 0.7, ease: [0.16, 1, 0.3, 1] },
                      );
                    });
                  },
                  { amount: 0.2 },
                ),
              );
            this.querySelectorAll<HTMLElement>('[data-meeting-hover],.meeting-cta,.meeting-copy').forEach((element) => {
              disposers.push(
                hover(element, () => {
                  const animation = animate(element, { y: -5 }, { duration: 0.28, ease: [0.16, 1, 0.3, 1] });
                  disposers.push(() => {
                    animation.stop();
                    element.style.removeProperty('transform');
                  });
                  return () => {
                    animation.stop();
                    const reset = animate(element, { y: 0 }, { duration: 0.45, ease: [0.16, 1, 0.3, 1] });
                    disposers.push(() => reset.complete());
                  };
                }),
              );
            });
            this.querySelectorAll('.meeting-faq-item').forEach((item) => {
              disposers.push(
                inView(
                  item,
                  () => {
                    run(
                      item,
                      { opacity: [0.8, 1], y: [compactMotion() ? 16 : 28, 0] },
                      { duration: 0.6, ease: [0.16, 1, 0.3, 1] },
                    );
                  },
                  { amount: 0.2 },
                ),
              );
            });
            this.dataset.motionReady = 'true';
          })
          .catch(() => {
            /* Native controls and content remain usable without the enhancement. */
          });
      };
      const scheduleMotion = () => {
        if ('requestIdleCallback' in window) {
          const handle = requestIdleCallback(loadMotion, { timeout: 3000 });
          disposers.push(() => cancelIdleCallback(handle));
        } else {
          const handle = setTimeout(loadMotion, 1200);
          disposers.push(() => clearTimeout(handle));
        }
      };
      if (document.readyState === 'complete') scheduleMotion();
      else addEventListener('load', scheduleMotion, { once: true, signal });
    }
    this.dispose = () => {
      disposed = true;
      controller.abort();
      observer.disconnect();
      stopMotion();
    };
  }
  disconnectedCallback() {
    this.dispose?.();
  }
}
if (!customElements.get('meeting-guide')) customElements.define('meeting-guide', MeetingGuide);
