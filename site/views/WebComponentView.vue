<template>
  <SectionDivider>
    Web Component
    <template #extra>
      <el-tag size="small" type="info" style="margin-left: 8px;">&lt;i-chart&gt;</el-tag>
    </template>
  </SectionDivider>

  <el-alert
    description="Set .data and .options on <i-chart>. After the component renders, use getChartInstance() to append or patch data."
    type="info"
    show-icon
    :closable="false"
    style="margin-bottom: 16px;"
  />

  <DemoGrid>

    <DemoCard title="Line Chart" tag='&lt;i-chart type="line"&gt;'>
      <i-chart ref="wcLineEl" type="line"></i-chart>
      <template #code>
        <pre v-pre class="code-block">&lt;i-chart id="myChart" type="line"&gt;&lt;/i-chart&gt;

&lt;script&gt;
const chart = document.getElementById('myChart');
chart.data = {
  categories: ['Jan','Feb','Mar','Apr','May','Jun'],
  series: [
    { name: 'Revenue', data: [820,932,901,934,1290,1330] },
    { name: 'Expenses', data: [620,732,701,734,1090,1130] },
  ],
};
chart.options = { title: 'Monthly Financials' };
&lt;/script&gt;</pre>
      </template>
    </DemoCard>

    <DemoCard title="Doughnut Chart" tag='&lt;i-chart type="pie"&gt;'>
      <i-chart ref="wcPieEl" type="pie"></i-chart>
      <template #code>
        <pre v-pre class="code-block">&lt;i-chart id="myChart" type="pie"&gt;&lt;/i-chart&gt;

&lt;script&gt;
const chart = document.getElementById('myChart');
chart.data = [
  { name: 'Chrome', value: 65 },
  { name: 'Firefox', value: 15 },
  { name: 'Safari', value: 12 },
  { name: 'Edge', value: 8 },
];
chart.options = { variant: 'doughnut', legend: { show: true, position: 'right' } };
&lt;/script&gt;</pre>
      </template>
    </DemoCard>

    <DemoCard title="Live Update">
      <template #tag>
        <el-button size="small" type="primary" @click="onWcRefresh">Refresh Data</el-button>
      </template>
      <i-chart ref="wcLiveEl" type="bar"></i-chart>
      <template #code>
        <pre v-pre class="code-block">&lt;i-chart id="myChart" type="bar"&gt;&lt;/i-chart&gt;
&lt;button onclick="refreshChart()"&gt;Refresh Data&lt;/button&gt;

&lt;script&gt;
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
&lt;/script&gt;</pre>
      </template>
    </DemoCard>

    <DemoCard title="Gauge">
      <template #tag>
        <el-button size="small" type="primary" @click="onWcPatch">Update Reading</el-button>
      </template>
      <i-chart ref="wcGaugeEl" type="gauge"></i-chart>
      <template #code>
        <pre v-pre class="code-block">&lt;i-chart id="score" type="gauge" style="height: 320px"&gt;&lt;/i-chart&gt;
&lt;button id="updateReading" type="button"&gt;Update Reading&lt;/button&gt;

&lt;script type="module"&gt;
import '@bndynet/icharts';

const element = document.getElementById('score');
element.data = { value: 72, max: 100, label: 'Score' };
element.options = { title: 'Performance Score', variant: 'percentage' };

await element.updateComplete;
const chart = element.getChartInstance();
const readings = [82, 91, 63, 75];
let sample = 0;

document.getElementById('updateReading').addEventListener('click', () =&gt; {
  const value = readings[sample % readings.length];
  sample += 1;
  // Preserve the existing max and label while updating the value and title.
  chart.patchData({ value }, {
    options: { title: `Performance Score · Sample ${sample}` },
  });
});
&lt;/script&gt;</pre>
      </template>
    </DemoCard>

    <DemoCard title="Append Time-Series Data" :card-style="{ gridColumn: '1 / -1' }">
      <template #tag>
        <el-button size="small" type="primary" @click="onWcAppend">Append Sample</el-button>
      </template>
      <i-chart ref="wcTelemetryEl" type="line"></i-chart>
      <template #code>
        <pre v-pre class="code-block">&lt;i-chart id="telemetry" type="line" style="height: 320px"&gt;&lt;/i-chart&gt;
&lt;button id="appendSample" type="button"&gt;Append Sample&lt;/button&gt;

&lt;script type="module"&gt;
import '@bndynet/icharts';

const element = document.getElementById('telemetry');
const windowMs = 60_000;
const stepMs = 5_000;
const maxPoints = 24;
let now = Date.now();

const readCpu = () =&gt; Math.round(35 + Math.random() * 45);
const timeAxis = (end) =&gt; ({
  type: 'time', dateFormat: 'mm:ss', min: end - windowMs, max: end,
});

const categories = Array.from({ length: maxPoints }, (_, index) =&gt;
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

document.getElementById('appendSample').addEventListener('click', () =&gt; {
  now += stepMs;
  chart.appendData({
    categories: [now],
    series: [{ name: 'CPU %', data: [readCpu()] }],
  }, {
    maxPoints,
    options: { xAxis: timeAxis(now) },
  });
});
&lt;/script&gt;</pre>
      </template>
    </DemoCard>

  </DemoGrid>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import type { IChartElement } from '@bndynet/icharts';
import SectionDivider from '../components/SectionDivider.vue';
import DemoGrid from '../components/DemoGrid.vue';
import DemoCard from '../components/DemoCard.vue';
import { xyData, pieData } from './charts/sharedData';

const wcLineEl = ref<IChartElement>();
const wcPieEl = ref<IChartElement>();
const wcLiveEl = ref<IChartElement>();
const wcGaugeEl = ref<IChartElement>();
const wcTelemetryEl = ref<IChartElement>();

const SCORE_READINGS = [82, 91, 63, 75];
const TELEMETRY_WINDOW_MS = 60_000;
const TELEMETRY_STEP_MS = 5_000;
const TELEMETRY_MAX_POINTS = 24;
let scoreSample = 0;
let lastSampleAt = 0;

function randomBarData() {
  return Array.from({ length: 4 }, () => Math.round(Math.random() * 500 + 100));
}

function onWcRefresh() {
  if (wcLiveEl.value) {
    wcLiveEl.value.data = {
      categories: ['Q1', 'Q2', 'Q3', 'Q4'],
      series: [
        { name: 'Product A', data: randomBarData() },
        { name: 'Product B', data: randomBarData() },
      ],
    };
  }
}

function readCpu(): number {
  return Math.round(35 + Math.random() * 45);
}

function telemetryTimeAxis(end: number) {
  return { type: 'time' as const, dateFormat: 'mm:ss', min: end - TELEMETRY_WINDOW_MS, max: end };
}

async function onWcAppend() {
  const element = wcTelemetryEl.value;
  if (!element) return;
  await element.updateComplete;
  const chart = element.getChartInstance();
  if (!chart) return;

  lastSampleAt += TELEMETRY_STEP_MS;
  chart.appendData({
    categories: [lastSampleAt],
    series: [{ name: 'CPU %', data: [readCpu()] }],
  }, {
    maxPoints: TELEMETRY_MAX_POINTS,
    options: { xAxis: telemetryTimeAxis(lastSampleAt) },
  });
}

async function onWcPatch() {
  const element = wcGaugeEl.value;
  if (!element) return;
  await element.updateComplete;
  const chart = element.getChartInstance();
  if (!chart) return;

  const value = SCORE_READINGS[scoreSample % SCORE_READINGS.length];
  scoreSample += 1;
  chart.patchData({ value }, {
    options: { title: `Performance Score · Sample ${scoreSample}` },
  });
}

onMounted(() => {
  if (wcLineEl.value) {
    wcLineEl.value.data = xyData;
    wcLineEl.value.options = { title: 'Monthly Financials' };
  }
  if (wcPieEl.value) {
    wcPieEl.value.data = pieData;
    wcPieEl.value.options = {
      title: 'Browser Market Share',
      variant: 'doughnut',
      legend: { show: true, position: 'right' },
    };
  }
  if (wcLiveEl.value) {
    wcLiveEl.value.data = {
      categories: ['Q1', 'Q2', 'Q3', 'Q4'],
      series: [
        { name: 'Product A', data: randomBarData() },
        { name: 'Product B', data: randomBarData() },
      ],
    };
    wcLiveEl.value.options = { title: 'Quarterly Sales' };
  }
  if (wcGaugeEl.value) {
    wcGaugeEl.value.data = { value: 72, max: 100, label: 'Score' };
    wcGaugeEl.value.options = { title: 'Performance Score', variant: 'percentage' };
  }
  if (wcTelemetryEl.value) {
    lastSampleAt = Date.now();
    const categories = Array.from({ length: TELEMETRY_MAX_POINTS }, (_, index) =>
      lastSampleAt - (TELEMETRY_MAX_POINTS - 1 - index) * TELEMETRY_STEP_MS,
    );
    wcTelemetryEl.value.data = {
      categories,
      series: [{ name: 'CPU %', data: categories.map(readCpu) }],
    };
    wcTelemetryEl.value.options = {
      title: 'CPU Usage · Last 60 Seconds',
      variant: 'race',
      xAxis: telemetryTimeAxis(lastSampleAt),
      yAxis: { min: 0, max: 100 },
    };
  }
});
</script>
