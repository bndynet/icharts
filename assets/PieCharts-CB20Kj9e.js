import{d as g,o as h,a as f,c as C,b as a,e as t,f as v,g as r,F as k,r as n}from"./index-DPwDzk48.js";import{c as i}from"./api-Bf48r4W3.js";import{S as D,D as o,a as b}from"./DemoCard-DCv5fBHO.js";import{p as l,a as S}from"./sharedData-BG93Bxbn.js";import"./_plugin-vue_export-helper-DlAUqK2U.js";const N=g({__name:"PieCharts",setup(w){const s=n(),u=n(),c=n(),d=n();return h(()=>{const p=l.reduce((e,m)=>e+m.value,0);i(s.value.chartEl,"pie",l,{title:"Browser Market Share"}),i(u.value.chartEl,"pie",l,{title:"Browser Market Share",variant:"doughnut",legend:{show:!0,position:"right"},centerLabels:[`${p}`,"TOTAL"]}),i(c.value.chartEl,"pie",l,{title:"Nightingale Rose",variant:"nightingale"}),i(d.value.chartEl,"pie",S,{title:"Traffic Sources by Year",legend:{show:!0,position:"bottom"}})}),(p,e)=>(f(),C(k,null,[a(D,null,{default:t(()=>[...e[0]||(e[0]=[v("Pie Charts",-1)])]),_:1}),a(b,null,{default:t(()=>[a(o,{ref_key:"pieCard",ref:s,title:"Pie Chart",tag:'type="pie"'},{code:t(()=>[...e[1]||(e[1]=[r("pre",{class:"code-block"},`createChart(el, 'pie', [
  { name: 'Chrome', value: 65 },
  { name: 'Firefox', value: 15 },
  { name: 'Safari', value: 12 },
  { name: 'Edge', value: 8 },
], { title: 'Browser Market Share' });`,-1)])]),_:1},512),a(o,{ref_key:"doughnutCard",ref:u,title:"Doughnut",tag:'variant="doughnut"'},{code:t(()=>[...e[2]||(e[2]=[r("pre",{class:"code-block"},`createChart(el, 'pie', pieData, {
  variant: 'doughnut',
  legend: { show: true, position: 'right' },
  centerLabels: [
    \`\${pieData.reduce((sum, item) => sum + item.value, 0)}\`,
    'Total',
  ],
});`,-1)])]),_:1},512),a(o,{ref_key:"roseCard",ref:c,title:"Nightingale Rose",tag:'variant="nightingale"'},{code:t(()=>[...e[3]||(e[3]=[r("pre",{class:"code-block"},`createChart(el, 'pie', pieData, {
  variant: 'nightingale',
});`,-1)])]),_:1},512),a(o,{ref_key:"concentricCard",ref:d,title:"Concentric Rings",tag:'type="pie" (multi-series)'},{code:t(()=>[...e[4]||(e[4]=[r("pre",{class:"code-block"},`createChart(el, 'pie', {
  series: [
    { name: '2025', data: [
      { name: 'Search', value: 60 },
      { name: 'Direct', value: 40 },
    ]},
    { name: '2026', data: [
      { name: 'Search', value: 75 },
      { name: 'Direct', value: 25 },
    ]},
  ],
}, { legend: { show: true, position: 'bottom' } });`,-1)])]),_:1},512)]),_:1})],64))}});export{N as default};
