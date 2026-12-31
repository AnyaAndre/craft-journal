// Turns the Expo web export into one self-contained HTML file: npm run preview
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
const dir = 'dist/_expo/static/js/web/';
const js = readFileSync(dir + readdirSync(dir).find(f => f.endsWith('.js')), 'utf8').replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
writeFileSync('dist/preview.html', `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Sewing Journal</title>
<meta name="claude:search" content="A tracker for sewing, knitting and crochet, laid out as a phone app. People log projects, fabric and yarn stock, craft days and costs, and see statistics. In English and Russian. Lilac and raspberry look with drawn fabric swatches. Also: fabric and yarn stash inventory, craft planner, sewing diary.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>html,body{height:100%;margin:0}body{overflow:hidden;background:#EADFEC;color-scheme:light}#root{display:flex;height:100%;flex:1}
:focus-visible{outline:2px solid #B02A5B;outline-offset:2px}input:focus,textarea:focus{outline-offset:-2px}</style></head>
<body><div id="root"></div><script>${js}</script></body></html>`);
