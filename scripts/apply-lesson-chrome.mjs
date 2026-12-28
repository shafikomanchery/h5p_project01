#!/usr/bin/env node
/**
 * One-off maintenance: point lesson pages at shared CSS and chrome.
 * Does not modify scripts or H5P hooks.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const files = fs.readdirSync(root).filter((f) => {
  if (!f.endsWith(".html")) return false;
  const full = path.join(root, f);
  const body = fs.readFileSync(full, "utf8");
  return body.includes("h5p-bridge.js");
});

const headLinks = `  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="./assets/css/site.css">
  <link rel="stylesheet" href="./assets/tracking/h5p-player.css">`;

const header = `  <header class="site-header">
    <div class="container site-header__inner">
      <a class="brand" href="./index.html">
        <span class="brand__mark" aria-hidden="true">OCS</span>
        <span class="brand__text">
          <span class="brand__name">Online Cambridge School</span>
          <span class="brand__tag">IGCSE Physics</span>
        </span>
      </a>
      <nav class="site-nav" aria-label="Primary">
        <a href="./physics.html">My courses</a>
        <a href="./admin-login.html">Staff login</a>
      </nav>
    </div>
  </header>`;

const footer = `  <footer class="site-footer">
    <div class="container site-footer__inner">
      <span>&copy; Online Cambridge School</span>
      <a href="./physics.html">Back to Physics</a>
    </div>
  </footer>`;

for (const file of files) {
  const full = path.join(root, file);
  let html = fs.readFileSync(full, "utf8");

  html = html.replace(/<style>[\s\S]*?<\/style>\s*/i, "");

  if (!html.includes("assets/css/site.css")) {
    html = html.replace(
      /(<meta name="viewport"[^>]*>)/i,
      `$1\n${headLinks}`,
    );
  }

  html = html.replace(/<body[^>]*>/i, '<body class="page-lesson">');

  html = html.replace(
    /<header class="site-header">[\s\S]*?<\/header>/i,
    header,
  );

  html = html.replace(
    /<footer class="site-footer">[\s\S]*?<\/footer>/i,
    footer,
  );

  const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const lessonTitle = h1Match
    ? h1Match[1].replace(/<[^>]+>/g, "").trim()
    : "Lesson";

  html = html.replace(
    /<main id="main-content" class="[^"]*"[^>]*>/i,
    `<main id="main-content" class="container page-main page-main--lesson" tabindex="-1">
    <nav class="breadcrumb" aria-label="Breadcrumb">
      <a href="./index.html">Subjects</a>
      <span aria-hidden="true">/</span>
      <a href="./physics.html">Physics</a>
      <span aria-hidden="true">/</span>
      <span aria-current="page">${lessonTitle}</span>
    </nav>`,
  );

  html = html.replace(
    /<p class="label">Interactive lesson<\/p>/i,
    '<p class="eyebrow">Interactive lesson</p>',
  );

  html = html.replace(/class="player-card"/g, 'class="player-card section-card"');

  fs.writeFileSync(full, html);
  console.log("Updated", file);
}