<div align="center">
  <img src="./docs/portfolio-banner.svg" alt="Narendra Anyam — Data Engineering, Full-Stack and Applied AI" width="100%" />

  <p>
    <a href="https://narendra101.github.io/"><strong>Live portfolio</strong></a> ·
    <a href="https://www.linkedin.com/in/narendra-anyam/">LinkedIn</a> ·
    <a href="https://github.com/narendra101">GitHub</a>
  </p>

  <a href="https://github.com/narendra101/narendra101.github.io/actions/workflows/pages.yml">
    <img src="https://github.com/narendra101/narendra101.github.io/actions/workflows/pages.yml/badge.svg" alt="Pages build and deployment" />
  </a>
  <img src="https://img.shields.io/badge/React-TypeScript-3178c6?style=flat-square" alt="React and TypeScript" />
  <img src="https://img.shields.io/badge/Hosted_on-GitHub_Pages-24292f?style=flat-square" alt="Hosted on GitHub Pages" />
</div>

## About

This is my personal portfolio, built to share my work across data engineering, full-stack development and applied AI. It brings together selected projects, professional experience, technical skills and interactive tools.

## Explore

| Section | What you'll find |
| --- | --- |
| [Portfolio](https://narendra101.github.io/) | Experience, skills, projects and contact links |
| [Strivex](https://narendra101.github.io/strivex/) | A local-first workspace for tasks, boards, time tracking and planning |
| [Career Studio demo](https://narendra101.github.io/career-studio-demo.mp4) | A synthetic-data walkthrough of a Chrome career assistant with local retrieval and editable drafts |
| [Browser tools](https://narendra101.github.io/tools/) | Utilities for text, data, media, development and security |
| [Drawing Studio](https://narendra101.github.io/tools/drawing-studio/) | A browser-based drawing workspace with painting, vector, board and motion tools |

## Featured project — Career Studio

A local-first Chrome extension and Python service for reviewing job fields, retrieving career evidence, and drafting editable application answers.

[![Career Studio interface walkthrough](./public/career-studio-panel.gif)](https://narendra101.github.io/career-studio-demo.mp4)

The walkthrough uses fictional data and simulated responses. [Watch the video](https://narendra101.github.io/career-studio-demo.mp4) or [request setup help](mailto:narendra11470@gmail.com?subject=Career%20Studio%20setup%20help).

## Built with

- **Interface** — React, TypeScript, Vite and Tailwind CSS
- **Motion and visuals** — Motion, Three.js and React Three Fiber
- **Browser tools** — Client-side utilities, including an in-memory SQLite playground
- **Delivery** — GitHub Actions builds the site and deploys it to GitHub Pages from `master`

## Run locally

Use Node.js 22 and npm.

~~~bash
npm ci
npm run dev
~~~

Open the local URL printed by Vite. For a production build and type checks, run

~~~bash
npm run lint
npm run build
npm run preview
~~~

The portfolio builds as a static site in `dist/`. The production build also generates static route pages for the browser tools.

## Repository guide

~~~text
src/                    React application and portfolio sections
src/components/tools/   Browser utilities and Drawing Studio
public/                 Static assets, Strivex and the Career Studio demo
scripts/                Static Pages route generation
.github/workflows/      Build and deployment workflow
docs/                   README artwork
~~~

## Deployment

GitHub Pages is configured to use GitHub Actions. Pushes to `master` run type checking and the production build, then deploy the generated site. Pull requests targeting `master` run the checks without deploying.

[View workflow runs](https://github.com/narendra101/narendra101.github.io/actions/workflows/pages.yml)

## Connect

Find me on [LinkedIn](https://www.linkedin.com/in/narendra-anyam/) or explore my work on [GitHub](https://github.com/narendra101).
