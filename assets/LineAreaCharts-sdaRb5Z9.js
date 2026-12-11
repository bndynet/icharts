import{d as Z,o as U,w as $,a as O,c as B,b as i,e as n,f as T,g as r,h as H,v as z,F as J,r as o}from"./index-DPwDzk48.js";import{c as l}from"./api-Bf48r4W3.js";import{S as j,D as d,a as G}from"./DemoCard-DCv5fBHO.js";import{x as q}from"./sharedData-BG93Bxbn.js";import{_ as K}from"./_plugin-vue_export-helper-DlAUqK2U.js";const Q={class:"sampling-control"},X=357e3,ee=1e-9,ae=Z({__name:"LineAreaCharts",setup(te){const x=o(),y=o(),p=o("none"),g=o(),v=o(),h=o(),k=o(),C=o(),b=o(),M=o(),D=o(),A=o(),S={categories:["Mon","Tue","Wed","Thu","Fri","Sat","Sun"],series:[{name:"Visits",data:[820,932,901,934,1290,1330,1520]}]},L=Date.UTC(2026,11,11,1),w={categories:Array.from({length:5},(s,e)=>L+e*5*6e4),series:[{name:"CPU",data:[53,59,76,71,61]},{name:"Latency",data:[81,88,144,127,105]}]},E={categories:["Mon","Tue","Wed","Thu","Fri","Sat","Sun"],series:[{name:"Direct",data:[320,302,301,334,390,330,320]},{name:"Search",data:[120,132,101,134,90,230,210]},{name:"Referral",data:[220,182,191,234,290,330,310]}]},V={categories:[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20],series:[{name:"Trend",data:[5,8,3,12,6,9,15,7,11,4,8,13,6,10,14,3,9,7,12,8]}]},P={categories:["2024-01-01","2024-02-01","2024-03-01","2024-04-01","2024-05-01","2024-06-01"],series:[{name:"Revenue",data:[820,932,901,934,1290,1330]},{name:"Expenses",data:[620,732,701,734,1090,1130]}]},W=Date.UTC(2024,0,1),_={categories:Array.from({length:7},(s,e)=>W+e*864e5),series:[{name:"Visits",data:[120,145,98,167,203,180,221]}]};function F(s){const e=s*1e6;return Math.abs(e)>=1?`${e.toFixed(2)} µs`:`${(s*1e9).toFixed(2)} ns`}function N(){const s=Array.from({length:X},(t,c)=>c*ee),e=s.map(t=>{const c=.45*Math.sin(2*Math.PI*18e3*t),f=.015*Math.sin(2*Math.PI*42e4*t),u=t>=22e-5?.35:0;return 3+c+f+u}),m=s.map(t=>3.3+.02*Math.sin(2*Math.PI*12e3*t)),a=s.map(t=>2.5+.025*Math.sin(2*Math.PI*24e3*t));return{categories:s,series:[{name:"Vin",data:m},{name:"Vout",data:e},{name:"Vref",data:a}]}}function I(){const e=Array.from({length:2400},(t,c)=>c*1e-7),m=e.map(t=>3+.28*Math.sin(2*Math.PI*1400*t)+.04*Math.sin(2*Math.PI*8200*t)),a=e.map(t=>2.72+.12*Math.sin(2*Math.PI*900*t+.8));return{categories:e,series:[{name:"Vout",data:m},{name:"Vref",data:a}]}}return U(()=>{const s=N(),e=l(y.value.chartEl,"line",s,{title:"Voltage Waveforms",legend:{show:!0,position:"bottom"},xAxis:{type:"value",includeZero:!1,formatLabel:a=>F(Number(a))},yAxis:{includeZero:!1,formatLabel:a=>`${Number(a).toFixed(2)} V`},series:{"*":{lineWidth:1.2,sampling:p.value}},dataZoom:!0,toolbox:{feature:{dataZoom:{yAxisIndex:0,title:{zoom:"区域缩放",back:"退出缩放"}},restore:{title:"还原"}}},tooltip:{customHtml:async a=>{var f;if(a.kind!=="axis")return"";const t=(f=a.series.find(u=>Array.isArray(u.rawValue)))==null?void 0:f.rawValue;if(!Array.isArray(t))return`${a.axisValueLabel}`;const c=a.series.map(u=>{const Y=u.rawValue,R=Array.isArray(Y)?Y[1]:u.value;return`${u.name} = ${Number(R).toFixed(6)} V`});return`<b>t = ${F(Number(t[0]))}</b><br/>`+c.join("<br/>")}}});$(p,a=>{e.updateOptions({series:{"*":{lineWidth:1.2,sampling:a}}})});const m=I();l(g.value.chartEl,"line",m,{title:"Vout and Vref — Filled Difference",legend:{show:!0,position:"bottom"},xAxis:{type:"value",includeZero:!1,formatLabel:a=>`${(Number(a)*1e6).toFixed(1)} µs`},yAxis:{includeZero:!1,formatLabel:a=>`${Number(a).toFixed(2)} V`},series:{"*":{lineWidth:0}},bands:[{between:["Vout","Vref"],opacity:1}]}),l(x.value.chartEl,"line",q,{title:"Monthly Financials"}),l(v.value.chartEl,"line",{categories:["09:00","09:05","09:10","09:15","09:20","09:25"],series:[{name:"Connected readings",data:[2,3,null,5,3,2]},{name:"Recorded state",data:[7,7,null,6,8,8]}]},{series:{"Connected readings":{connectNulls:!0},"Recorded state":{step:"end"}}}),l(h.value.chartEl,"area",S,{title:"Weekly Visits"}),l(k.value.chartEl,"area",E,{stacked:!0,title:"Traffic Sources"}),l(C.value.chartEl,"line",w,{xAxis:{type:"time",dateFormat:"HH:mm"},yAxis:[{name:"CPU",unit:"%",min:0,max:100},{name:"Latency",unit:" ms",min:0,max:250}],series:{CPU:{markLines:["average",{xAxis:"2026-12-11T01:10:00Z",name:"Deploy"}],markPoints:["max","min"]},Latency:{yAxisIndex:1,markLines:[{yAxis:120.125,name:"Latency threshold"}]}}}),l(b.value.chartEl,"line",V,{variant:"spark"}),l(M.value.chartEl,"area",V,{variant:"spark",series:{"*":{smooth:.6}}}),l(D.value.chartEl,"line",P,{title:"Monthly Revenue (Date Strings)",xAxis:{dateFormat:"MM/DD",cursorFormat:"YYYY-MM-DD"},tooltip:{dateFormat:"YYYY-MM-DD"}}),l(A.value.chartEl,"area",_,{title:"Daily Visits (Timestamps)",xAxis:{dateFormat:"MM-DD",cursorFormat:"YYYY-MM-DD"},tooltip:{dateFormat:"YYYY-MM-DD"}})}),(s,e)=>(O(),B(J,null,[i(j,null,{default:n(()=>[...e[1]||(e[1]=[T("Line & Area Charts",-1)])]),_:1}),i(G,null,{default:n(()=>[i(d,{ref_key:"waveformCard",ref:y,title:"Numeric Waveform — 357k Samples / 3 Channels","card-style":{gridColumn:"1 / -1"},"box-style":{height:"420px"}},{tag:n(()=>[r("label",Q,[e[3]||(e[3]=T(" Sampling ",-1)),H(r("select",{"onUpdate:modelValue":e[0]||(e[0]=m=>p.value=m)},[...e[2]||(e[2]=[r("option",{value:"none"},"Full data",-1),r("option",{value:"lttb"},"LTTB",-1),r("option",{value:"minmax"},"Min / max",-1)])],512),[[z,p.value]])])]),code:n(()=>[...e[4]||(e[4]=[r("pre",{class:"code-block"},`const chart = createChart(el, 'line', {
  categories: timeArray,             // numeric seconds: x coordinates
  series: [
    { name: 'Vin', data: vinValues },
    { name: 'Vout', data: voutValues },
    { name: 'Vref', data: vrefValues },
  ],
}, {
  legend: { show: true, position: 'bottom' },
  xAxis: {
    type: 'value',
    includeZero: false,
    formatLabel: (v) => \`\${Number(v) * 1e6} µs\`,
  },
  series: { '*': {
    lineWidth: 1.2,
    sampling: 'none',
  }},
  dataZoom: true,
  toolbox: { feature: {
    dataZoom: {
      yAxisIndex: 0,
      title: { zoom: '区域缩放', back: '退出缩放' },
    },
    restore: { title: '还原' },
  }},
});

chart.updateOptions({ series: { '*': { lineWidth: 1.2, sampling: 'minmax' } } });`,-1)])]),_:1},512),i(d,{ref_key:"bandCard",ref:g,title:"Band Fill — Between Two Curves",tag:"bands: Vout ↔ Vref","card-style":{gridColumn:"1 / -1"},"box-style":{height:"300px"}},{code:n(()=>[...e[5]||(e[5]=[r("pre",{class:"code-block"},`createChart(el, 'line', {
  categories: timeArray,
  series: [
    { name: 'Vout', data: voutValues },
    { name: 'Vref', data: vrefValues },
  ],
}, {
  xAxis: { type: 'value' },
  series: { '*': { lineWidth: 0 } },
  bands: [{
    between: ['Vout', 'Vref'],
    opacity: 1,
  }],
});`,-1)])]),_:1},512),i(d,{ref_key:"lineCard",ref:x,title:"Line Chart",tag:'type="line"'},{code:n(()=>[...e[6]||(e[6]=[r("pre",{class:"code-block"},`createChart(el, 'line', {
  categories: ['Jan','Feb','Mar','Apr','May','Jun'],
  series: [
    { name: 'Revenue', data: [820,932,901,934,1290,1330] },
    { name: 'Expenses', data: [620,732,701,734,1090,1130] },
  ],
}, { title: 'Monthly Financials' });`,-1)])]),_:1},512),i(d,{ref_key:"gapsCard",ref:v,title:"Missing Readings and Step Changes"},{code:n(()=>[...e[7]||(e[7]=[r("pre",{class:"code-block"},`createChart(el, 'line', {
  categories: ['09:00', '09:05', '09:10', '09:15', '09:20', '09:25'],
  series: [
    { name: 'Connected readings', data: [2, 3, null, 5, 3, 2] },
    { name: 'Recorded state', data: [7, 7, null, 6, 8, 8] },
  ],
}, {
  series: {
    'Connected readings': { connectNulls: true },
    'Recorded state': { step: 'end' },
  },
});`,-1)])]),_:1},512),i(d,{ref_key:"areaCard",ref:h,title:"Area Chart",tag:'type="area"'},{code:n(()=>[...e[8]||(e[8]=[r("pre",{class:"code-block"},`createChart(el, 'area', {
  categories: ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],
  series: [{ name: 'Visits', data: [820,932,901,934,1290,1330,1520] }],
}, { title: 'Weekly Visits' });`,-1)])]),_:1},512),i(d,{ref_key:"stackedAreaCard",ref:k,title:"Stacked Area",tag:"stacked: true"},{code:n(()=>[...e[9]||(e[9]=[r("pre",{class:"code-block"},`createChart(el, 'area', data, {
  stacked: true,
  title: 'Traffic Sources',
});`,-1)])]),_:1},512),i(d,{ref_key:"markCard",ref:C,title:"Thresholds and Event Markers",tag:"markLines"},{code:n(()=>[...e[10]||(e[10]=[r("pre",{class:"code-block"},`createChart(el, 'line', telemetryData, {
  xAxis: { type: 'time', dateFormat: 'HH:mm' },
  yAxis: [
    { name: 'CPU', unit: '%', min: 0, max: 100 },
    { name: 'Latency', unit: ' ms', min: 0, max: 250 },
  ],
  series: {
    CPU: {
      markLines: ['average', { xAxis: '2026-12-11T01:10:00Z', name: 'Deploy' }],
      markPoints: ['max', 'min'],
    },
    Latency: {
      yAxisIndex: 1,
      markLines: [{ yAxis: 120.125, name: 'Latency threshold' }],
    },
  },
});`,-1)])]),_:1},512),i(d,{ref_key:"sparkCard",ref:b,title:"Spark Line",tag:'variant="spark"',"box-style":"height: 80px;"},{code:n(()=>[...e[11]||(e[11]=[r("pre",{class:"code-block"},"createChart(el, 'line', data, { variant: 'spark' });",-1)])]),_:1},512),i(d,{ref_key:"sparkAreaCard",ref:M,title:"Spark Area",tag:'type="area" variant="spark"',"box-style":"height: 80px;"},{code:n(()=>[...e[12]||(e[12]=[r("pre",{class:"code-block"},"createChart(el, 'area', data, { variant: 'spark', series: { '*': { smooth: 0.6 } } });",-1)])]),_:1},512),i(d,{ref_key:"timeStrCard",ref:D,title:"Time Axis — Date Strings",tag:"categories: ['2024-01-01', ...]"},{code:n(()=>[...e[13]||(e[13]=[r("pre",{class:"code-block"},`createChart(el, 'line', {
  categories: ['2024-01-01','2024-02-01','2024-03-01',...],
  series: [{ name: 'Revenue', data: [...] }],
}, {
  xAxis: { dateFormat: 'MM/DD', cursorFormat: 'YYYY-MM-DD' },
  tooltip: { dateFormat: 'YYYY-MM-DD' },
});`,-1)])]),_:1},512),i(d,{ref_key:"timeTsCard",ref:A,title:"Time Axis — Unix Timestamps",tag:"categories: [1704067200000, ...]"},{code:n(()=>[...e[14]||(e[14]=[r("pre",{class:"code-block"},`createChart(el, 'area', {
  categories: [/* 13-digit ms timestamps */],
  series: [{ name: 'Visits', data: [...] }],
}, {
  xAxis: { dateFormat: 'MM-DD', cursorFormat: 'YYYY-MM-DD' },
  tooltip: { dateFormat: 'YYYY-MM-DD' },
});`,-1)])]),_:1},512)]),_:1})],64))}}),le=K(ae,[["__scopeId","data-v-6be7f101"]]);export{le as default};
