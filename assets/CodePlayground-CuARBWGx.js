import{r,j as e}from"./index-DQR4VjVm.js";import{a as N,A as f,C as S,P as g,b as y,O as E,f as P}from"./ToolControls-DRWBaKx7.js";import{P as H}from"./play-BXywpi8c.js";import{S as B}from"./sparkles-CpEumMMr.js";import{T as U}from"./trash-2-0kdGbOiB.js";import"./copy-BpBeFYwq.js";const s={html:`<div class="card">
  <h1>Hello!</h1>
  <p>Edit the code, then press Run.</p>
  <button id="count-btn">Click me</button>
  <p id="output">Clicks: 0</p>
</div>`,css:`body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  font-family: system-ui, sans-serif;
  background: #0f172a;
  color: #f8fafc;
}
.card {
  padding: 2rem 2.5rem;
  border-radius: 1rem;
  background: #1e293b;
  text-align: center;
}
h1 { margin: 0 0 .5rem; color: #ffad6c; }
button {
  padding: .6rem 1.2rem;
  border: 0;
  border-radius: 999px;
  background: #f97316;
  color: #101113;
  font-weight: 700;
  cursor: pointer;
}`,js:`let clicks = 0;
const button = document.getElementById("count-btn");
const output = document.getElementById("output");
button.addEventListener("click", () => {
  clicks += 1;
  output.textContent = "Clicks: " + clicks;
});`};function a(l,c,t){const n=t.replace(/<\/script/gi,"<\\/script");return["<!doctype html>","<html>","<head>",'<meta charset="utf-8">',"<style>",c,"</style>","</head>","<body>",l,"<script>",n,"<\/script>","</body>","</html>"].join(`
`)}function K({themeColor:l}){const c=N(l),[t,n]=r.useState("html"),[i,d]=r.useState(s.html),[m,p]=r.useState(s.css),[h,u]=r.useState(s.js),[b,j]=r.useState(()=>a(s.html,s.css,s.js)),x={html:i,css:m,js:h},w={html:d,css:p,js:u},C=()=>j(a(i,m,h)),k=()=>{d(s.html),p(s.css),u(s.js),j(a(s.html,s.css,s.js))},v=()=>{t==="html"&&d(""),t==="css"&&p(""),t==="js"&&u("")};return e.jsxs("div",{children:[e.jsxs("div",{className:"mb-4 flex flex-wrap items-center gap-2",children:[e.jsxs(f,{onClick:C,title:"Run the code in the preview",children:[e.jsx(H,{className:"h-3.5 w-3.5"})," Run"]}),e.jsxs(f,{onClick:k,children:[e.jsx(B,{className:"h-3.5 w-3.5"})," Sample"]}),e.jsxs(f,{onClick:v,disabled:!x[t],children:[e.jsx(U,{className:"h-3.5 w-3.5"})," Clear ",t.toUpperCase()]}),e.jsx(S,{text:a(i,m,h),label:"Copy HTML file",className:"ml-auto"})]}),e.jsxs("div",{className:"grid gap-4 md:grid-cols-2",children:[e.jsxs("div",{children:[e.jsx(g,{label:`Code · ${t.toUpperCase()}`,children:e.jsx(y,{text:x[t],title:`Copy ${t.toUpperCase()}`})}),e.jsx("div",{className:"mb-2 flex flex-wrap gap-2",children:["html","css","js"].map(o=>e.jsx(E,{active:t===o,accent:c,onClick:()=>n(o),children:o.toUpperCase()},o))}),e.jsx("textarea",{value:x[t],onChange:o=>w[t](o.target.value),onKeyDown:o=>{(o.ctrlKey||o.metaKey)&&o.key==="Enter"&&(o.preventDefault(),C())},spellCheck:!1,autoCapitalize:"off",autoCorrect:"off","aria-label":`${t.toUpperCase()} code`,placeholder:t==="html"?"<h1>Hello</h1>":t==="css"?"body { color: red; }":'console.log("Hi");',className:"h-56 w-full resize-y rounded-xl border border-white/10 bg-black/40 p-4 font-mono text-xs leading-relaxed text-white/85 outline-none transition placeholder:text-white/25 focus:border-white/25 md:h-72"}),e.jsx("p",{className:"mt-2 font-mono text-[10px] uppercase tracking-[.14em] text-white/35",children:"Press Ctrl+Enter or Run to update the preview · Use the browser console in the preview for logs"})]}),e.jsxs("div",{children:[e.jsx(g,{label:"Preview",children:e.jsx(y,{text:b,title:"Copy full HTML"})}),e.jsx("iframe",{title:"Code preview",srcDoc:b,sandbox:"allow-scripts allow-modals",className:"h-[22rem] w-full rounded-xl border border-white/10 bg-white md:h-[26.5rem]"})]})]}),e.jsx("p",{className:P,children:"Code runs in a sandbox · It cannot access your page or data"})]})}export{K as CodePlayground};
