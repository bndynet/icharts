<template>
  <SectionDivider>Line &amp; Area Charts</SectionDivider>
  <DemoGrid>

    <DemoCard
      ref="waveformCard"
      title="Numeric Waveform — 357k Samples / 3 Channels"
      :card-style="{ gridColumn: '1 / -1' }"
      :box-style="{ height: '420px' }"
    >
      <template #tag>
        <label class="sampling-control">
          Sampling
          <select v-model="waveformSampling">
            <option value="none">Full data</option>
            <option value="lttb">LTTB</option>
            <option value="minmax">Min / max</option>
          </select>
        </label>
      </template>
      <template #code>
        <pre v-pre class="code-block">const chart = createChart(el, 'line', {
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
    formatLabel: (v) => `${Number(v) * 1e6} µs`,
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

chart.updateOptions({ series: { '*': { lineWidth: 1.2, sampling: 'minmax' } } });</pre>
      </template>
    </DemoCard>

    <DemoCard
      ref="bandCard"
      title="Band Fill — Between Two Curves"
      tag="bands: Vout ↔ Vref"
      :card-style="{ gridColumn: '1 / -1' }"
      :box-style="{ height: '300px' }"
    >
      <template #code>
        <pre v-pre class="code-block">createChart(el, 'line', {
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
});</pre>
      </template>
    </DemoCard>

    <DemoCard ref="lineCard" title="Line Chart" tag='type="line"'>
      <template #code>
        <pre v-pre class="code-block">createChart(el, 'line', {
  categories: ['Jan','Feb','Mar','Apr','May','Jun'],
  series: [
    { name: 'Revenue', data: [820,932,901,934,1290,1330] },
    { name: 'Expenses', data: [620,732,701,734,1090,1130] },
  ],
}, { title: 'Monthly Financials' });</pre>
      </template>
    </DemoCard>

    <DemoCard ref="gapsCard" title="Missing Readings and Step Changes">
      <template #code>
        <pre v-pre class="code-block">createChart(el, 'line', {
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
});</pre>
      </template>
    </DemoCard>

    <DemoCard ref="areaCard" title="Area Chart" tag='type="area"'>
      <template #code>
        <pre v-pre class="code-block">createChart(el, 'area', {
  categories: ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],
  series: [{ name: 'Visits', data: [820,932,901,934,1290,1330,1520] }],
}, { title: 'Weekly Visits' });</pre>
      </template>
    </DemoCard>

    <DemoCard ref="stackedAreaCard" title="Stacked Area" tag="stacked: true">
      <template #code>
        <pre v-pre class="code-block">createChart(el, 'area', data, {
  stacked: true,
  title: 'Traffic Sources',
});</pre>
      </template>
    </DemoCard>

    <DemoCard ref="markCard" title="Thresholds and Event Markers" tag="markLines">
      <template #code>
        <pre v-pre class="code-block">createChart(el, 'line', telemetryData, {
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
});</pre>
      </template>
    </DemoCard>

    <DemoCard ref="sparkCard" title="Spark Line" tag='variant="spark"' box-style="height: 80px;">
      <template #code>
        <pre v-pre class="code-block">createChart(el, 'line', data, { variant: 'spark' });</pre>
      </template>
    </DemoCard>

    <DemoCard ref="sparkAreaCard" title="Spark Area" tag='type="area" variant="spark"' box-style="height: 80px;">
      <template #code>
        <pre v-pre class="code-block">createChart(el, 'area', data, { variant: 'spark', series: { '*': { smooth: 0.6 } } });</pre>
      </template>
    </DemoCard>

    <DemoCard ref="timeStrCard" title="Time Axis — Date Strings" tag="categories: ['2024-01-01', ...]">
      <template #code>
        <pre v-pre class="code-block">createChart(el, 'line', {
  categories: ['2024-01-01','2024-02-01','2024-03-01',...],
  series: [{ name: 'Revenue', data: [...] }],
}, {
  xAxis: { dateFormat: 'MM/DD', cursorFormat: 'YYYY-MM-DD' },
  tooltip: { dateFormat: 'YYYY-MM-DD' },
});</pre>
      </template>
    </DemoCard>

    <DemoCard ref="timeTsCard" title="Time Axis — Unix Timestamps" tag="categories: [1704067200000, ...]">
      <template #code>
        <pre v-pre class="code-block">createChart(el, 'area', {
  categories: [/* 13-digit ms timestamps */],
  series: [{ name: 'Visits', data: [...] }],
}, {
  xAxis: { dateFormat: 'MM-DD', cursorFormat: 'YYYY-MM-DD' },
  tooltip: { dateFormat: 'YYYY-MM-DD' },
});</pre>
      </template>
    </DemoCard>

  </DemoGrid>
</template>

<script setup lang="ts">
import { ref, onMounted, watch } from 'vue';
import { createChart, type SeriesOptions } from '@bndynet/icharts';
import SectionDivider from '../../components/SectionDivider.vue';
import DemoGrid from '../../components/DemoGrid.vue';
import DemoCard from '../../components/DemoCard.vue';
import { xyData } from './sharedData';

type CardRef = InstanceType<typeof DemoCard>;

const lineCard = ref<CardRef>();
const waveformCard = ref<CardRef>();
const waveformSampling = ref<NonNullable<SeriesOptions['sampling']>>('none');
const bandCard = ref<CardRef>();
const gapsCard = ref<CardRef>();
const areaCard = ref<CardRef>();
const stackedAreaCard = ref<CardRef>();
const markCard = ref<CardRef>();
const sparkCard = ref<CardRef>();
const sparkAreaCard = ref<CardRef>();
const timeStrCard = ref<CardRef>();
const timeTsCard = ref<CardRef>();

const weekData = {
  categories: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  series: [{ name: 'Visits', data: [820, 932, 901, 934, 1290, 1330, 1520] }],
};

const telemetryStart = Date.UTC(2026, 11, 11, 1);
const telemetryData = {
  categories: Array.from({ length: 5 }, (_, i) => telemetryStart + i * 5 * 60_000),
  series: [
    { name: 'CPU', data: [53, 59, 76, 71, 61] },
    { name: 'Latency', data: [81, 88, 144, 127, 105] },
  ],
};

const trafficData = {
  categories: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  series: [
    { name: 'Direct', data: [320, 302, 301, 334, 390, 330, 320] },
    { name: 'Search', data: [120, 132, 101, 134, 90, 230, 210] },
    { name: 'Referral', data: [220, 182, 191, 234, 290, 330, 310] },
  ],
};

const sparkData = {
  categories: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
  series: [{ name: 'Trend', data: [5, 8, 3, 12, 6, 9, 15, 7, 11, 4, 8, 13, 6, 10, 14, 3, 9, 7, 12, 8] }],
};

const timeStrData = {
  categories: ['2024-01-01', '2024-02-01', '2024-03-01', '2024-04-01', '2024-05-01', '2024-06-01'],
  series: [
    { name: 'Revenue', data: [820, 932, 901, 934, 1290, 1330] },
    { name: 'Expenses', data: [620, 732, 701, 734, 1090, 1130] },
  ],
};

const timeOrigin = Date.UTC(2024, 0, 1);
const timeTsData = {
  categories: Array.from({ length: 7 }, (_, i) => timeOrigin + i * 86400000),
  series: [{ name: 'Visits', data: [120, 145, 98, 167, 203, 180, 221] }],
};

const WAVEFORM_POINT_COUNT = 357_000;
const WAVEFORM_SAMPLE_PERIOD = 1e-9;

function formatWaveTime(value: number): string {
  const microseconds = value * 1e6;
  if (Math.abs(microseconds) >= 1) return `${microseconds.toFixed(2)} µs`;
  return `${(value * 1e9).toFixed(2)} ns`;
}

function buildWaveformData() {
  const categories = Array.from(
    { length: WAVEFORM_POINT_COUNT },
    (_, i) => i * WAVEFORM_SAMPLE_PERIOD,
  );
  const vout = categories.map((time) => {
    const carrier = 0.45 * Math.sin(2 * Math.PI * 18_000 * time);
    const ripple = 0.015 * Math.sin(2 * Math.PI * 420_000 * time);
    const step = time >= 0.00022 ? 0.35 : 0;
    return 3.0 + carrier + ripple + step;
  });
  const vin = categories.map((time) =>
    3.3 + 0.02 * Math.sin(2 * Math.PI * 12_000 * time),
  );
  const vref = categories.map((time) =>
    2.5 + 0.025 * Math.sin(2 * Math.PI * 24_000 * time),
  );
  return {
    categories,
    series: [
      { name: 'Vin', data: vin },
      { name: 'Vout', data: vout },
      { name: 'Vref', data: vref },
    ],
  };
}

function buildBandData() {
  const count = 2400;
  const categories = Array.from({ length: count }, (_, i) => i * 1e-7);
  const vout = categories.map((time) =>
    3.0 + 0.28 * Math.sin(2 * Math.PI * 1400 * time) +
    0.04 * Math.sin(2 * Math.PI * 8200 * time),
  );
  const vref = categories.map((time) =>
    2.72 + 0.12 * Math.sin(2 * Math.PI * 900 * time + 0.8),
  );
  return {
    categories,
    series: [
      { name: 'Vout', data: vout },
      { name: 'Vref', data: vref },
    ],
  };
}

// No manual cleanup needed — `IChart` installs a hidden sentinel custom
// element in each container; the browser's `disconnectedCallback` fires the
// moment Vue tears this view's DOM down, which auto-disposes every chart
// and removes its global-registry entry. See `src/disconnect-sentinel.ts`.
onMounted(() => {
  const waveformData = buildWaveformData();
  const waveformChart = createChart(waveformCard.value!.chartEl!, 'line', waveformData, {
    title: 'Voltage Waveforms',
    legend: { show: true, position: 'bottom' },
    xAxis: {
      type: 'value',
      includeZero: false,
      formatLabel: (value) => formatWaveTime(Number(value)),
    },
    yAxis: {
      includeZero: false,
      formatLabel: (value) => `${Number(value).toFixed(2)} V`,
    },
    series: {
      '*': {
        lineWidth: 1.2,
        sampling: waveformSampling.value,
      },
    },
    dataZoom: true,
    toolbox: {
      feature: {
        dataZoom: {
          yAxisIndex: 0,
          title: { zoom: '区域缩放', back: '退出缩放' },
        },
        restore: { title: '还原' },
      },
    },
    tooltip: {
      customHtml: async (ctx) => {
        if (ctx.kind !== 'axis') return '';
        const firstPoint = ctx.series.find((item) => Array.isArray(item.rawValue))?.rawValue;
        if (!Array.isArray(firstPoint)) return `${ctx.axisValueLabel}`;
        const values = ctx.series.map((item) => {
          const point = item.rawValue;
          const value = Array.isArray(point) ? point[1] : item.value;
          return `${item.name} = ${Number(value).toFixed(6)} V`;
        });
        return `<b>t = ${formatWaveTime(Number(firstPoint[0]))}</b><br/>` +
          values.join('<br/>');
      },
    },
  });
  watch(waveformSampling, (sampling) => {
    waveformChart.updateOptions({ series: { '*': { lineWidth: 1.2, sampling } } });
  });
  const bandData = buildBandData();
  createChart(bandCard.value!.chartEl!, 'line', bandData, {
    title: 'Vout and Vref — Filled Difference',
    legend: { show: true, position: 'bottom' },
    xAxis: {
      type: 'value',
      includeZero: false,
      formatLabel: (value) => `${(Number(value) * 1e6).toFixed(1)} µs`,
    },
    yAxis: {
      includeZero: false,
      formatLabel: (value) => `${Number(value).toFixed(2)} V`,
    },
    series: { '*': { lineWidth: 0 } },
    bands: [{ between: ['Vout', 'Vref'], opacity: 1 }],
  });
  createChart(lineCard.value!.chartEl!, 'line', xyData, { title: 'Monthly Financials' });
  createChart(gapsCard.value!.chartEl!, 'line', {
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
  });
  createChart(areaCard.value!.chartEl!, 'area', weekData, { title: 'Weekly Visits' });
  createChart(stackedAreaCard.value!.chartEl!, 'area', trafficData, {
    stacked: true,
    title: 'Traffic Sources',
  });
  createChart(markCard.value!.chartEl!, 'line', telemetryData, {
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
  });
  createChart(sparkCard.value!.chartEl!, 'line', sparkData, { variant: 'spark' });
  createChart(sparkAreaCard.value!.chartEl!, 'area', sparkData, {
    variant: 'spark',
    series: { '*': { smooth: 0.6 } },
  });
  createChart(timeStrCard.value!.chartEl!, 'line', timeStrData, {
    title: 'Monthly Revenue (Date Strings)',
    xAxis: { dateFormat: 'MM/DD', cursorFormat: 'YYYY-MM-DD' },
    tooltip: { dateFormat: 'YYYY-MM-DD' },
  });
  createChart(timeTsCard.value!.chartEl!, 'area', timeTsData, {
    title: 'Daily Visits (Timestamps)',
    xAxis: { dateFormat: 'MM-DD', cursorFormat: 'YYYY-MM-DD' },
    tooltip: { dateFormat: 'YYYY-MM-DD' },
  });
});
</script>

<style scoped>
.sampling-control {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.sampling-control select {
  min-height: 28px;
  padding: 2px 8px;
  border: 1px solid var(--el-border-color);
  border-radius: var(--el-border-radius-base);
  background: var(--el-bg-color);
  color: var(--el-text-color-primary);
  font: inherit;
}
</style>
