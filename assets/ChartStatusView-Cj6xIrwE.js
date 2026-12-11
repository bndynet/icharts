import{d as z,o as W,i as M,m as b,a as B,c as H,b as a,e as s,f as o,g as r,r as C}from"./index-DPwDzk48.js";import{c as $}from"./api-Bf48r4W3.js";import{S as L,D as T,a as I}from"./DemoCard-DCv5fBHO.js";import"./_plugin-vue_export-helper-DlAUqK2U.js";const U={class:"status-page"},V={class:"status-demo"},q={class:"status-controls"},F={class:"status-demo"},O={class:"status-controls"},A={class:"status-demo"},G={class:"status-controls"},K={slot:"error",class:"slot-state"},X=z({__name:"ChartStatusView",setup(Z){const S=C(),x=C(),i=C(),g=C(),c=C(),D=`data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72"><rect x="8" y="8" width="80" height="56" rx="12" fill="#fff1f0"/><path d="M48 22 67 55H29L48 22Z" fill="#f56c6c"/><path d="M48 33v10m0 5v1" stroke="white" stroke-width="3" stroke-linecap="round"/></svg>')}`,d={categories:["Mon","Tue","Wed","Thu","Fri","Sat","Sun"],series:[{name:"Visitors",data:[320,410,370,520,460,610,570]},{name:"Signups",data:[90,120,105,160,145,190,175]}]};let p,h,E=!1,R=!1,N=!1;function k(){p&&clearTimeout(p),p=void 0}function m(t){k();const e=c.value;e&&(t==="ready"&&!R&&(e.setData(d),R=!0),e.setStatus(t==="ready"?{type:"ready"}:{type:t,message:t==="loading"?"Refreshing the report…":t==="empty"?"No visitors match these filters.":"The report service is temporarily unavailable."}))}function w(t){k();const e=g.value;e&&(t==="ready"&&!E&&(e.setData(d),E=!0),e.setStatus(t==="ready"?{type:"ready"}:{type:t,message:t==="loading"?"Refreshing the report…":t==="empty"?"No visitors match these filters.":"The report service is temporarily unavailable."}))}function f(t){k(),i.value&&(t==="ready"&&!N&&(i.value.data=d,i.value.options={title:"Weekly report"},N=!0),i.value.status=t==="ready"?{type:"ready"}:{type:t,message:t==="loading"?"Refreshing the report…":t==="empty"?"No visitors match these filters.":"The report service is temporarily unavailable."}),t==="loading"&&(p=setTimeout(()=>{i.value&&(i.value.status={type:"ready"}),p=void 0},1800))}return W(()=>{x.value&&(g.value=$(x.value,"line",{categories:[],series:[]},{title:"Weekly report",status:{type:"loading",message:"Connecting to the report service…"}})),S.value&&(c.value=$(S.value,"line",{categories:[],series:[]},{title:"Weekly report",status:{type:"loading",message:"Connecting to the report service…"},statusRenderer:(t,e)=>{const u=document.createElement("section");u.className=`chart-status-custom chart-status-custom-${t.type}`;const v=document.createElement("img");v.alt="",v.src=t.type==="error"?D:`data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72"><rect x="8" y="8" width="80" height="56" rx="12" fill="#eef5ff"/><circle cx="43" cy="34" r="13" fill="none" stroke="#409eff" stroke-width="5"/><path d="m53 44 12 12" stroke="#409eff" stroke-width="5" stroke-linecap="round"/></svg>')}`;const l=document.createElement("strong");l.textContent=t.type==="loading"?"Updating the report":t.type==="empty"?"Nothing to display yet":"Report temporarily unavailable";const y=document.createElement("span");if(y.textContent=t.message??"",u.append(v,l,y),t.type==="loading"){const n=document.createElement("span");n.className="chart-status-demo-spinner",n.setAttribute("aria-hidden","true"),u.prepend(n)}if(t.type==="error"){const n=document.createElement("button");n.className="chart-status-demo-retry",n.textContent="Retry request",n.onclick=()=>{m("loading"),p=setTimeout(()=>m("ready"),1800)},u.append(n)}return e.append(u),()=>u.remove()}})),i.value&&(i.value.status={type:"loading",message:"Connecting to the report service…"}),h=setTimeout(()=>{g.value&&(g.value.setData(d),g.value.setStatus({type:"ready"}),E=!0),c.value&&(c.value.setData(d),c.value.setStatus({type:"ready"}),R=!0),i.value&&(i.value.data=d,i.value.options={title:"Weekly report"},i.value.status={type:"ready"},N=!0),h=void 0},1e4)}),M(()=>{k(),h&&clearTimeout(h)}),(t,e)=>{const u=b("el-tag"),v=b("el-alert"),l=b("el-button"),y=b("el-button-group");return B(),H("div",U,[a(L,null,{extra:s(()=>[a(u,{size:"small",type:"info",style:{"margin-left":"8px"}},{default:s(()=>[...e[13]||(e[13]=[o("loading · empty · error",-1)])]),_:1})]),default:s(()=>[e[14]||(e[14]=o(" Chart Status ",-1))]),_:1}),a(v,{type:"info","show-icon":"",closable:!1,style:{"margin-bottom":"16px"}},{default:s(()=>[...e[15]||(e[15]=[o(" Keep the last chart frame visible while refreshing, show a clear empty state for filter results, or present a retry action after a request fails. Both ",-1),r("code",null,"createChart()",-1),o(" and ",-1),r("code",null,"<i-chart>",-1),o(" support custom HTML with images, icons, and buttons. ",-1)])]),_:1}),a(I,null,{default:s(()=>[a(T,{title:"Default status UI",tag:"built-in overlay"},{code:s(()=>[...e[20]||(e[20]=[r("pre",{class:"code-block"},`const chart = createChart(el, 'line', data, {
  title: 'Weekly report',
  // No statusRenderer: icharts shows its built-in overlay and spinner.
});

chart.setStatus({ type: 'loading', message: 'Refreshing report…' });
// On success: chart.setData(nextData); chart.setStatus({ type: 'ready' });
// No rows: chart.setStatus({ type: 'empty', message: 'No matching results' });
// Failure: chart.setStatus({ type: 'error', message: 'Could not load report' });`,-1)])]),default:s(()=>[r("div",V,[r("div",q,[a(y,null,{default:s(()=>[a(l,{size:"small",onClick:e[0]||(e[0]=n=>w("loading"))},{default:s(()=>[...e[16]||(e[16]=[o("Loading",-1)])]),_:1}),a(l,{size:"small",onClick:e[1]||(e[1]=n=>w("empty"))},{default:s(()=>[...e[17]||(e[17]=[o("Empty",-1)])]),_:1}),a(l,{size:"small",type:"danger",onClick:e[2]||(e[2]=n=>w("error"))},{default:s(()=>[...e[18]||(e[18]=[o("Error",-1)])]),_:1}),a(l,{size:"small",type:"success",onClick:e[3]||(e[3]=n=>w("ready"))},{default:s(()=>[...e[19]||(e[19]=[o("Ready",-1)])]),_:1})]),_:1})]),r("div",{ref_key:"defaultChartEl",ref:x,class:"status-chart"},null,512)])]),_:1}),a(T,{title:"Custom DOM renderer",tag:"createChart · statusRenderer"},{code:s(()=>[...e[25]||(e[25]=[r("pre",{class:"code-block"},`const chart = createChart(el, 'line', data, {
  statusRenderer: (status, layer) => {
    const panel = document.createElement('section');
    panel.className = 'report-state';

    const image = document.createElement('img');
    image.src = status.type === 'error'
      ? '/assets/report-error.svg'
      : '/assets/no-results.svg';
    image.alt = '';

    const message = document.createElement('p');
    message.textContent = status.message ?? 'Report unavailable';
    panel.append(image, message);

    if (status.type === 'error') {
      const retry = document.createElement('button');
      retry.textContent = 'Try again';
      retry.onclick = reloadReport;
      panel.append(retry);
    }

    layer.append(panel);
    return () => panel.remove();
  },
});

chart.setStatus({ type: 'loading', message: 'Refreshing report…' });
// On success: chart.setData(nextData); chart.setStatus({ type: 'ready' });
// No rows: chart.setStatus({ type: 'empty', message: 'No matching results' });
// Failure: chart.setStatus({ type: 'error', message: 'Could not load report' });`,-1)])]),default:s(()=>[r("div",F,[r("div",O,[a(y,null,{default:s(()=>[a(l,{size:"small",onClick:e[4]||(e[4]=n=>m("loading"))},{default:s(()=>[...e[21]||(e[21]=[o("Loading",-1)])]),_:1}),a(l,{size:"small",onClick:e[5]||(e[5]=n=>m("empty"))},{default:s(()=>[...e[22]||(e[22]=[o("Empty",-1)])]),_:1}),a(l,{size:"small",type:"danger",onClick:e[6]||(e[6]=n=>m("error"))},{default:s(()=>[...e[23]||(e[23]=[o("Error",-1)])]),_:1}),a(l,{size:"small",type:"success",onClick:e[7]||(e[7]=n=>m("ready"))},{default:s(()=>[...e[24]||(e[24]=[o("Ready",-1)])]),_:1})]),_:1})]),r("div",{ref_key:"imperativeChartEl",ref:S,class:"status-chart"},null,512)])]),_:1}),a(T,{title:"Named HTML slots",tag:"<i-chart> · loading / empty / error"},{code:s(()=>[...e[35]||(e[35]=[r("pre",{class:"code-block"},`<i-chart id="report" type="line">
  <section slot="loading" class="report-state">
    <img src="/assets/spinner.svg" alt="" />
    <strong>Syncing your report</strong>
  </section>
  <section slot="empty" class="report-state">
    <img src="/assets/no-results.svg" alt="" />
    <strong>No matching results</strong>
  </section>
  <section slot="error" class="report-state">
    <img src="/assets/report-error.svg" alt="" />
    <strong>Report unavailable</strong>
    <button onclick="reloadReport()">Try again</button>
  </section>
</i-chart>

<script>
const chart = document.querySelector('#report');
chart.data = data;
chart.status = { type: 'loading', message: 'Refreshing…' };
// Set { type: 'ready' } after success, or 'empty' / 'error' as needed.
<\/script>`,-1)])]),default:s(()=>[r("div",A,[r("div",G,[a(y,null,{default:s(()=>[a(l,{size:"small",onClick:e[8]||(e[8]=n=>f("loading"))},{default:s(()=>[...e[26]||(e[26]=[o("Loading",-1)])]),_:1}),a(l,{size:"small",onClick:e[9]||(e[9]=n=>f("empty"))},{default:s(()=>[...e[27]||(e[27]=[o("Empty",-1)])]),_:1}),a(l,{size:"small",type:"danger",onClick:e[10]||(e[10]=n=>f("error"))},{default:s(()=>[...e[28]||(e[28]=[o("Error",-1)])]),_:1}),a(l,{size:"small",type:"success",onClick:e[11]||(e[11]=n=>f("ready"))},{default:s(()=>[...e[29]||(e[29]=[o("Ready",-1)])]),_:1})]),_:1})]),r("i-chart",{ref_key:"webComponentEl",ref:i,type:"line",class:"status-chart status-web-component"},[e[33]||(e[33]=r("section",{slot:"loading",class:"slot-state"},[r("span",{class:"slot-spinner","aria-hidden":"true"}),r("strong",null,"Syncing your report"),r("span",null,"New data will appear in a moment.")],-1)),e[34]||(e[34]=r("section",{slot:"empty",class:"slot-state"},[r("span",{class:"slot-icon slot-icon-empty","aria-hidden":"true"},"⌕"),r("strong",null,"No matching results"),r("span",null,"Try changing the date range or filters.")],-1)),r("section",K,[r("img",{class:"slot-image",src:D,alt:""}),e[31]||(e[31]=r("strong",null,"We couldn't load this report",-1)),e[32]||(e[32]=r("span",null,"Check your connection, then try again.",-1)),a(l,{size:"small",type:"primary",onClick:e[12]||(e[12]=n=>f("loading"))},{default:s(()=>[...e[30]||(e[30]=[o("Try again",-1)])]),_:1})])],512)])]),_:1})]),_:1})])}}});export{X as default};
