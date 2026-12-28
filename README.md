# Emily's Farm

A gentle little farm to explore: watch the animals wander and move around the
scene with a mouse, touch, or the arrow buttons. There are no scores, timers, or
win states.

The game is a small static site, with no build step or external runtime
dependencies. Play it locally by opening `index.html`, or serve the repository
with any static web server.

## Publish on GitHub Pages

The workflow in [`.github/workflows/pages.yml`](.github/workflows/pages.yml)
publishes the site whenever changes are pushed to `main`. In the repository's
**Settings → Pages**, set **Build and deployment → Source** to **GitHub Actions**
if it is not already selected. After pushing to `main`, the `Deploy to GitHub
Pages` workflow publishes the game at
<https://smowheer.github.io/emilys-farm/>.

## RDD

Project goals and requirements live in [`.rdd/`](.rdd/README.md). The reusable
RDD conventions were installed from
[`smowheer/rdd-metamodel`](https://github.com/smowheer/rdd-metamodel/tree/e17a42cd6db646d7046d5a0279eaf9923b7a8e7d228ff146e7ffb19045f30082).
