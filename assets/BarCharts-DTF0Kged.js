import{d as g,o as y,a as v,c as p,b as a,e as r,f as A,g as t,F as k,r as s}from"./index-DPwDzk48.js";import{c as o}from"./api-Bf48r4W3.js";import{S as B,D as n,a as S}from"./DemoCard-DCv5fBHO.js";import"./_plugin-vue_export-helper-DlAUqK2U.js";const D=g({__name:"BarCharts",setup(Q){const i=s(),d=s(),c=s(),u=s(),m=s(),b=s(),f=s(),x={categories:["Q1","Q2","Q3","Q4"],series:[{name:"Product A",data:[430,460,390,510]},{name:"Product B",data:[320,382,301,354]}]},C={categories:["Chrome","Firefox","Safari","Edge","Opera"],series:[{name:"Share %",data:[65,15,12,5,3]}]},h={categories:Array.from({length:24},(l,e)=>`${String(e).padStart(2,"0")}:00`),series:[{name:"Requests",data:[120,90,60,45,30,25,40,70,110,150,180,200,190,170,160,175,210,230,220,190,150,130,140,135]}]};return y(()=>{o(i.value.chartEl,"bar",x,{title:"Quarterly Sales"}),o(d.value.chartEl,"bar",{categories:["Q1","Q2","Q3","Q4"],series:[{name:"Revenue",data:[1200,1500,1400,1700]},{name:"Orders",data:[12,18,15,21]}]},{yAxis:[{min:0,max:2e3,interval:500,splitLine:!0,formatLabel:l=>`$${l}`},{minInterval:1,splitNumber:3,axisLine:!1,axisTick:!1,axisLabel:!0,splitLine:!1}],series:{Orders:{yAxisIndex:1}}}),o(c.value.chartEl,"bar",x,{stacked:!0,title:"Stacked Revenue"}),o(u.value.chartEl,"bar",C,{variant:"horizontal",title:"Browser Share",xAxis:{show:!1},series:{"Share %":{showLabel:!0}}}),o(m.value.chartEl,"bar",{categories:["Chrome","Firefox","Safari","Edge"],series:[{name:"Share",data:[65,15,12,8]}]},{title:"Browser Share",colorByCategory:!0,colorMap:{Chrome:"#4285F4",Firefox:"#FF7139",Safari:"#1B88CA",Edge:"#0078D7"}}),o(b.value.chartEl,"bar",{categories:["North America","South America","Europe","Africa","Asia","Oceania"],series:[{name:"Revenue",data:[920,410,720,230,840,160]}]},{title:"Revenue by Continent",xAxis:{rotate:45}}),o(f.value.chartEl,"bar",h,{title:"Hourly Requests",xAxis:{labelInterval:0,rotate:45}})}),(l,e)=>(v(),p(k,null,[a(B,null,{default:r(()=>[...e[0]||(e[0]=[A("Bar Charts",-1)])]),_:1}),a(S,null,{default:r(()=>[a(n,{ref_key:"barCard",ref:i,title:"Bar Chart",tag:'type="bar"'},{code:r(()=>[...e[1]||(e[1]=[t("pre",{class:"code-block"},`createChart(el, 'bar', {
  categories: ['Q1','Q2','Q3','Q4'],
  series: [
    { name: 'Product A', data: [430,460,390,510] },
    { name: 'Product B', data: [320,382,301,354] },
  ],
}, { title: 'Quarterly Sales' });`,-1)])]),_:1},512),a(n,{ref_key:"dualAxisBarCard",ref:d,title:"Dual Y-Axis Bar",tag:"yAxis.interval"},{code:r(()=>[...e[2]||(e[2]=[t("pre",{class:"code-block"},`createChart(el, 'bar', {
  categories: ['Q1', 'Q2', 'Q3', 'Q4'],
  series: [
    { name: 'Revenue', data: [1200, 1500, 1400, 1700] },
    { name: 'Orders', data: [12, 18, 15, 21] },
  ],
}, {
  yAxis: [
    { min: 0, max: 2000, interval: 500, splitLine: true, formatLabel: (value) => \`$\${value}\` },
    {
      minInterval: 1, splitNumber: 3,
      axisLine: false, axisTick: false, axisLabel: true, splitLine: false,
    },
  ],
  series: { Orders: { yAxisIndex: 1 } },
});`,-1)])]),_:1},512),a(n,{ref_key:"stackedBarCard",ref:c,title:"Stacked Bar",tag:"stacked: true"},{code:r(()=>[...e[3]||(e[3]=[t("pre",{class:"code-block"},`createChart(el, 'bar', data, {
  stacked: true,
  title: 'Stacked Revenue',
});`,-1)])]),_:1},512),a(n,{ref_key:"hbarCard",ref:u,title:"Horizontal Bar",tag:'variant="horizontal"'},{code:r(()=>[...e[4]||(e[4]=[t("pre",{class:"code-block"},`createChart(el, 'bar', data, {
  variant: 'horizontal',
  title: 'Browser Share',
  xAxis: { show: false },
  series: { 'Share %': { showLabel: true } },
});`,-1)])]),_:1},512),a(n,{ref_key:"colorByCategoryCard",ref:m,title:"Distinct Colors per Category",tag:"colorByCategory"},{code:r(()=>[...e[5]||(e[5]=[t("pre",{class:"code-block"},`createChart(el, 'bar', {
  categories: ['Chrome', 'Firefox', 'Safari', 'Edge'],
  series: [{ name: 'Share', data: [65, 15, 12, 8] }],
}, {
  title: 'Browser Share',
  colorByCategory: true,
  colorMap: {
    Chrome:  '#4285F4',
    Firefox: '#FF7139',
    Safari:  '#1B88CA',
    Edge:    '#0078D7',
  },
});`,-1)])]),_:1},512),a(n,{ref_key:"rotatedLabelCard",ref:b,title:"Rotated Axis Labels",tag:"xAxis.rotate"},{code:r(()=>[...e[6]||(e[6]=[t("pre",{class:"code-block"},`createChart(el, 'bar', {
  categories: ['North America', 'South America', 'Europe', 'Africa', 'Asia', 'Oceania'],
  series: [{ name: 'Revenue', data: [920, 410, 720, 230, 840, 160] }],
}, { title: 'Revenue by Continent', xAxis: { rotate: 45 } });`,-1)])]),_:1},512),a(n,{ref_key:"labelIntervalCard",ref:f,title:"Show Every Label",tag:"xAxis.labelInterval"},{code:r(()=>[...e[7]||(e[7]=[t("pre",{class:"code-block"},`createChart(el, 'bar', {
  categories: ['00:00','01:00', ... '23:00'],
  series: [{ name: 'Requests', data: [120, 90, ...] }],
}, {
  title: 'Hourly Requests',
  xAxis: { labelInterval: 0, rotate: 45 },
});`,-1)])]),_:1},512)]),_:1})],64))}});export{D as default};
