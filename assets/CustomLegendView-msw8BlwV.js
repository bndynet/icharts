import{d as M,o as V,m as h,a as $,c as T,b as s,e as a,f as o,g as t,t as E,p as O,F as P,r as c}from"./index-DPwDzk48.js";import{c as f}from"./api-Bf48r4W3.js";import{S as z,D as v,a as U}from"./DemoCard-DCv5fBHO.js";import{p as u}from"./sharedData-BG93Bxbn.js";import{_ as G}from"./_plugin-vue_export-helper-DlAUqK2U.js";const J={class:"selection-demo"},j={class:"selection-controls"},A={class:"selection-demo"},H={class:"selection-controls"},W=M({__name:"CustomLegendView",setup(I){const C=c(),b=c(),y=c(),m=c(["Revenue"]),p=c(["Chrome"]);let i,d,_=0,x=0;function w(n){return n.length?n.join(" · "):"none"}function k(n){m.value=n.selected}function S(n){p.value=n.selected}function D(n){return{categories:["Jan","Feb","Mar","Apr","May","Jun"],series:[{name:"Revenue",data:[820,932,901,934,1290,1330].map(e=>e+n*80)},{name:"Expenses",data:[620,732,701,734,1090,1130].map(e=>e+n*40)}]}}function R(){i==null||i.setData(D(++_))}function L(){i==null||i.updateOptions({legend:{selection:{selected:["Revenue"],onChange:k}}}),m.value=["Revenue"]}function F(){x+=1,d==null||d.setData(u.map((n,e)=>({...n,value:n.value+x*(e+1)})))}function B(){d==null||d.updateOptions({legend:{show:!0,selection:{mode:"single",selected:["Chrome"],onChange:S}}}),p.value=["Chrome"]}return V(()=>{i=f(b.value,"line",D(_),{title:"Monthly Financials",legend:{selection:{selected:["Revenue"],onChange:k}}}),d=f(y.value,"pie",u,{title:"Browser Market Share",legend:{show:!0,selection:{mode:"single",selected:["Chrome"],onChange:S}}});const n=u.reduce((l,r)=>l+r.value,0),e=new Map(u.map(l=>[l.name,l.value])),g={Chrome:"🌐",Safari:"🧭",Edge:"🧩",Firefox:"🦊",Other:"📦"};f(C.value.chartEl,"pie",u,{legend:{show:!0,position:"right",formatLabel:l=>{const r=e.get(l)??0,N=(r/n*100).toFixed(0);return{segments:[{text:`${g[l]??"•"} ${l==="Chrome"?"Google Chrome":l}`,width:80,style:{fontWeight:800}},{text:`${r} (${N}%)`,width:60,align:"right",style:{color:"#9aa1ad"}}]}}},padding:20})}),(n,e)=>{const g=h("el-alert"),l=h("el-button"),r=h("el-button-group");return $(),T(P,null,[s(z,null,{default:a(()=>[...e[0]||(e[0]=[o("Custom Legend",-1)])]),_:1}),s(g,{type:"info",closable:!1,"show-icon":"",style:{"margin-bottom":"16px"}},{default:a(()=>[...e[1]||(e[1]=[o(" Click the highlighted legend items below: their background changes while every line and pie slice stays visible. The line card uses the default multiple mode; the pie card uses single mode. ",-1),t("strong",null,"Update data",-1),o(" keeps highlights, and ",-1),t("strong",null,"Reset selection",-1),o(" passes a new ",-1),t("code",null,"legend.selection.selected",-1),o(" list. The ",-1),t("code",null,"formatLabel",-1),o(" example shows how to customize the text rendered for each entry. ",-1),t("code",null,"legend.formatLabel: (name, index) => string | RichTextSpec",-1),o(" maps to ECharts' native ",-1),t("code",null,"legend.formatter",-1),o(". Use it to append values, units, status, or structured segments (auto-compiled to rich text) per entry. Side-edge legends (",-1),t("code",null,"position: 'left' / 'right'",-1),o(") automatically re-measure with the formatted text so long values don't bleed into the chart body. See ",-1),t("code",null,"LegendOptions",-1),o(" in the README for the full contract. ",-1)])]),_:1}),s(U,null,{default:a(()=>[s(v,{title:"Line: multiple selections",tag:"legend.selection"},{code:a(()=>[...e[4]||(e[4]=[t("pre",{class:"code-block"},`const data = {
  categories: ['Jan', 'Feb', 'Mar'],
  series: [
    { name: 'Revenue', data: [820, 932, 901] },
    { name: 'Expenses', data: [620, 732, 701] },
  ],
};
const chart = createChart(el, 'line', data, {
  legend: {
    selection: {
      selected: ['Revenue'],
      onChange: ({ selected }) => console.log(selected),
    },
  },
});

// Click Expenses: both entries get backgrounds, and both lines stay visible.
chart.setData({
  ...data,
  series: data.series.map((s) => ({ ...s, data: s.data.map((v) => v + 100) })),
});

// Explicitly passing selected resets the background highlights.
chart.updateOptions({ legend: { selection: { selected: ['Revenue'] } } });`,-1)])]),default:a(()=>[t("div",J,[t("div",{ref_key:"lineSelectionEl",ref:b,class:"selection-chart"},null,512),t("div",j,[s(r,null,{default:a(()=>[s(l,{size:"small",onClick:R},{default:a(()=>[...e[2]||(e[2]=[o("Update data",-1)])]),_:1}),s(l,{size:"small",onClick:L},{default:a(()=>[...e[3]||(e[3]=[o("Reset selection",-1)])]),_:1})]),_:1}),t("span",null,"Highlighted: "+E(w(m.value)),1)])])]),_:1}),s(v,{title:"Pie: single selection",tag:"mode: single"},{code:a(()=>[...e[7]||(e[7]=[t("pre",{class:"code-block"},`const data = [
  { name: 'Chrome', value: 65 },
  { name: 'Firefox', value: 15 },
  { name: 'Safari', value: 12 },
];
const chart = createChart(el, 'pie', data, {
  legend: {
    show: true,
    selection: {
      mode: 'single',
      selected: ['Chrome'],
      onChange: ({ selected }) => console.log(selected),
    },
  },
});

// Click another legend item: highlight moves; all slices stay visible.
chart.setData(data.map((slice) => ({ ...slice, value: slice.value + 5 })));`,-1)])]),default:a(()=>[t("div",A,[t("div",{ref_key:"pieSelectionEl",ref:y,class:"selection-chart"},null,512),t("div",H,[s(r,null,{default:a(()=>[s(l,{size:"small",onClick:F},{default:a(()=>[...e[5]||(e[5]=[o("Update data",-1)])]),_:1}),s(l,{size:"small",onClick:B},{default:a(()=>[...e[6]||(e[6]=[o("Reset selection",-1)])]),_:1})]),_:1}),t("span",null,"Highlighted: "+E(w(p.value)),1)])])]),_:1}),O(" ─────────── Pie: combined cases (value + newline + emoji) ─────────── "),s(v,{ref_key:"pieValueCard",ref:C,title:"Pie",tag:"formatLabel","card-style":"grid-column: 1 / -1;"},{code:a(()=>[...e[8]||(e[8]=[t("pre",{class:"code-block"},`const pieTotal = pieData.reduce((sum, d) => sum + d.value, 0);
const pieByName = new Map(pieData.map((d) => [d.name, d.value]));
const iconByName: Record<string, string> = {
  Chrome: '🌐',
  Safari: '🧭',
  Edge: '🧩',
  Firefox: '🦊',
  Other: '📦',
};

createChart(el, 'pie', pieData, {
  legend: {
    show: true,
    position: 'right',
    formatLabel: (name) => {
      const v = pieByName.get(name) ?? 0;
      const pct = ((v / pieTotal) * 100).toFixed(0);
      return {
        segments: [
          {
            text: \`\${iconByName[name] ?? '•'} \${name === 'Chrome' ? 'Google Chrome' : name}\`,
            width: 80,
            style: { fontWeight: 800 },
          },
          {
            text: \`\${v} (\${pct}%)\`,
            width: 60,
            align: 'right',
            style: { color: '#9aa1ad' },
          },
        ],
      };
    },
  },
  padding: 20,
});`,-1)])]),_:1},512)]),_:1})],64)}}}),Z=G(W,[["__scopeId","data-v-577a55ac"]]);export{Z as default};
