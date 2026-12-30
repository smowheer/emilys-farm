# Emily's Farm

A calm, full-screen 3D farm to explore with a phone held either way. The animals
wander on their own; drag with a finger on a phone or with the mouse on a
computer. Every visit grows a different farm. There are no scores, timers, or win states.

## Run locally

Install dependencies with `npm ci`, then run `npm run dev`. Create the
production site with `npm run build`; Vite writes it to `dist/`.
`npm test` plans hundreds of farms and checks that each one makes sense. Add
`?farm=123` to the address to see one particular farm again.
Third-party runtime licenses are included in
[`public/THIRD_PARTY_LICENSES.txt`](public/THIRD_PARTY_LICENSES.txt).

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
