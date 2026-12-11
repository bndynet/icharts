import{S as M,D as d,a as D}from"./DemoCard-DCv5fBHO.js";import{x as k,p as B}from"./sharedData-BG93Bxbn.js";import{d as I,o as L,m as v,a as Q,c as R,b as n,e as t,f as m,g as r,F as T,r as p}from"./index-DPwDzk48.js";import"./_plugin-vue_export-helper-DlAUqK2U.js";const U=6e4,S=5e3,x=24,V=I({__name:"WebComponentView",setup(F){const u=p(),h=p(),o=p(),s=p(),l=p(),C=[82,91,63,75];let y=0,i=0;function g(){return Array.from({length:4},()=>Math.round(Math.random()*500+100))}function b(){o.value&&(o.value.data={categories:["Q1","Q2","Q3","Q4"],series:[{name:"Product A",data:g()},{name:"Product B",data:g()}]})}function E(){return Math.round(35+Math.random()*45)}function w(a){return{type:"time",dateFormat:"mm:ss",min:a-U,max:a}}async function P(){const a=l.value;if(!a)return;await a.updateComplete;const e=a.getChartInstance();e&&(i+=S,e.appendData({categories:[i],series:[{name:"CPU %",data:[E()]}]},{maxPoints:x,options:{xAxis:w(i)}}))}async function A(){const a=s.value;if(!a)return;await a.updateComplete;const e=a.getChartInstance();if(!e)return;const c=C[y%C.length];y+=1,e.patchData({value:c},{options:{title:`Performance Score · Sample ${y}`}})}return L(()=>{if(u.value&&(u.value.data=k,u.value.options={title:"Monthly Financials"}),h.value&&(h.value.data=B,h.value.options={title:"Browser Market Share",variant:"doughnut",legend:{show:!0,position:"right"}}),o.value&&(o.value.data={categories:["Q1","Q2","Q3","Q4"],series:[{name:"Product A",data:g()},{name:"Product B",data:g()}]},o.value.options={title:"Quarterly Sales"}),s.value&&(s.value.data={value:72,max:100,label:"Score"},s.value.options={title:"Performance Score",variant:"percentage"}),l.value){i=Date.now();const a=Array.from({length:x},(e,c)=>i-(x-1-c)*S);l.value.data={categories:a,series:[{name:"CPU %",data:a.map(E)}]},l.value.options={title:"CPU Usage · Last 60 Seconds",variant:"race",xAxis:w(i),yAxis:{min:0,max:100}}}}),(a,e)=>{const c=v("el-tag"),_=v("el-alert"),f=v("el-button");return Q(),R(T,null,[n(M,null,{extra:t(()=>[n(c,{size:"small",type:"info",style:{"margin-left":"8px"}},{default:t(()=>[...e[0]||(e[0]=[m("<i-chart>",-1)])]),_:1})]),default:t(()=>[e[1]||(e[1]=m(" Web Component ",-1))]),_:1}),n(_,{description:"Set .data and .options on <i-chart>. After the component renders, use getChartInstance() to append or patch data.",type:"info","show-icon":"",closable:!1,style:{"margin-bottom":"16px"}}),n(D,null,{default:t(()=>[n(d,{title:"Line Chart",tag:'<i-chart type="line">'},{code:t(()=>[...e[2]||(e[2]=[r("pre",{class:"code-block"},`<i-chart id="myChart" type="line"></i-chart>

<script>
const chart = document.getElementById('myChart');
chart.data = {
  categories: ['Jan','Feb','Mar','Apr','May','Jun'],
  series: [
    { name: 'Revenue', data: [820,932,901,934,1290,1330] },
    { name: 'Expenses', data: [620,732,701,734,1090,1130] },
  ],
};
chart.options = { title: 'Monthly Financials' };
<\/script>`,-1)])]),default:t(()=>[r("i-chart",{ref_key:"wcLineEl",ref:u,type:"line"},null,512)]),_:1}),n(d,{title:"Doughnut Chart",tag:'<i-chart type="pie">'},{code:t(()=>[...e[3]||(e[3]=[r("pre",{class:"code-block"},`<i-chart id="myChart" type="pie"></i-chart>

<script>
const chart = document.getElementById('myChart');
chart.data = [
  { name: 'Chrome', value: 65 },
  { name: 'Firefox', value: 15 },
  { name: 'Safari', value: 12 },
  { name: 'Edge', value: 8 },
];
chart.options = { variant: 'doughnut', legend: { show: true, position: 'right' } };
<\/script>`,-1)])]),default:t(()=>[r("i-chart",{ref_key:"wcPieEl",ref:h,type:"pie"},null,512)]),_:1}),n(d,{title:"Live Update"},{tag:t(()=>[n(f,{size:"small",type:"primary",onClick:b},{default:t(()=>[...e[4]||(e[4]=[m("Refresh Data",-1)])]),_:1})]),code:t(()=>[...e[5]||(e[5]=[r("pre",{class:"code-block"},`<i-chart id="myChart" type="bar"></i-chart>
<button onclick="refreshChart()">Refresh Data</button>

<script>
const chart = document.getElementById('myChart');
function refreshChart() {
  chart.data = {
    categories: ['Q1','Q2','Q3','Q4'],
    series: [
      { name: 'Product A', data: randomData() },
      { name: 'Product B', data: randomData() },
    ],
  };
}
refreshChart();
<\/script>`,-1)])]),default:t(()=>[r("i-chart",{ref_key:"wcLiveEl",ref:o,type:"bar"},null,512)]),_:1}),n(d,{title:"Gauge"},{tag:t(()=>[n(f,{size:"small",type:"primary",onClick:A},{default:t(()=>[...e[6]||(e[6]=[m("Update Reading",-1)])]),_:1})]),code:t(()=>[...e[7]||(e[7]=[r("pre",{class:"code-block"},`<i-chart id="score" type="gauge" style="height: 320px"></i-chart>
<button id="updateReading" type="button">Update Reading</button>

<script type="module">
import '@bndynet/icharts';

const element = document.getElementById('score');
element.data = { value: 72, max: 100, label: 'Score' };
element.options = { title: 'Performance Score', variant: 'percentage' };

await element.updateComplete;
const chart = element.getChartInstance();
const readings = [82, 91, 63, 75];
let sample = 0;

document.getElementById('updateReading').addEventListener('click', () => {
  const value = readings[sample % readings.length];
  sample += 1;
  // Preserve the existing max and label while updating the value and title.
  chart.patchData({ value }, {
    options: { title: \`Performance Score · Sample \${sample}\` },
  });
});
<\/script>`,-1)])]),default:t(()=>[r("i-chart",{ref_key:"wcGaugeEl",ref:s,type:"gauge"},null,512)]),_:1}),n(d,{title:"Append Time-Series Data","card-style":{gridColumn:"1 / -1"}},{tag:t(()=>[n(f,{size:"small",type:"primary",onClick:P},{default:t(()=>[...e[8]||(e[8]=[m("Append Sample",-1)])]),_:1})]),code:t(()=>[...e[9]||(e[9]=[r("pre",{class:"code-block"},`<i-chart id="telemetry" type="line" style="height: 320px"></i-chart>
<button id="appendSample" type="button">Append Sample</button>

<script type="module">
import '@bndynet/icharts';

const element = document.getElementById('telemetry');
const windowMs = 60_000;
const stepMs = 5_000;
const maxPoints = 24;
let now = Date.now();

const readCpu = () => Math.round(35 + Math.random() * 45);
const timeAxis = (end) => ({
  type: 'time', dateFormat: 'mm:ss', min: end - windowMs, max: end,
});

const categories = Array.from({ length: maxPoints }, (_, index) =>
  now - (maxPoints - 1 - index) * stepMs,
);
element.data = { categories, series: [{ name: 'CPU %', data: categories.map(readCpu) }] };
element.options = {
  title: 'CPU Usage · Last 60 Seconds',
  variant: 'race',
  xAxis: timeAxis(now),
  yAxis: { min: 0, max: 100 },
};

await element.updateComplete;
const chart = element.getChartInstance();

document.getElementById('appendSample').addEventListener('click', () => {
  now += stepMs;
  chart.appendData({
    categories: [now],
    series: [{ name: 'CPU %', data: [readCpu()] }],
  }, {
    maxPoints,
    options: { xAxis: timeAxis(now) },
  });
});
<\/script>`,-1)])]),default:t(()=>[r("i-chart",{ref_key:"wcTelemetryEl",ref:l,type:"line"},null,512)]),_:1})]),_:1})],64)}}});export{V as default};
