<template>
  <SectionDivider>Bar Charts</SectionDivider>
  <DemoGrid>

    <DemoCard ref="barCard" title="Bar Chart" tag='type="bar"'>
      <template #code>
        <pre v-pre class="code-block">createChart(el, 'bar', {
  categories: ['Q1','Q2','Q3','Q4'],
  series: [
    { name: 'Product A', data: [430,460,390,510] },
    { name: 'Product B', data: [320,382,301,354] },
  ],
}, { title: 'Quarterly Sales' });</pre>
      </template>
    </DemoCard>

    <DemoCard ref="dualAxisBarCard" title="Dual Y-Axis Bar" tag="yAxis.interval">
      <template #code>
        <pre v-pre class="code-block">createChart(el, 'bar', {
  categories: ['Q1', 'Q2', 'Q3', 'Q4'],
  series: [
    { name: 'Revenue', data: [1200, 1500, 1400, 1700] },
    { name: 'Orders', data: [12, 18, 15, 21] },
  ],
}, {
  yAxis: [
    { min: 0, max: 2000, interval: 500, splitLine: true, formatLabel: (value) => `$${value}` },
    {
      minInterval: 1, splitNumber: 3,
      axisLine: false, axisTick: false, axisLabel: true, splitLine: false,
    },
  ],
  series: { Orders: { yAxisIndex: 1 } },
});</pre>
      </template>
    </DemoCard>

    <DemoCard ref="stackedBarCard" title="Stacked Bar" tag="stacked: true">
      <template #code>
        <pre v-pre class="code-block">createChart(el, 'bar', data, {
  stacked: true,
  title: 'Stacked Revenue',
});</pre>
      </template>
    </DemoCard>

    <DemoCard ref="hbarCard" title="Horizontal Bar" tag='variant="horizontal"'>
      <template #code>
        <pre v-pre class="code-block">createChart(el, 'bar', data, {
  variant: 'horizontal',
  title: 'Browser Share',
  xAxis: { show: false },
  series: { 'Share %': { showLabel: true } },
});</pre>
      </template>
    </DemoCard>

    <DemoCard ref="colorByCategoryCard" title="Distinct Colors per Category" tag="colorByCategory">
      <template #code>
        <pre v-pre class="code-block">createChart(el, 'bar', {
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
});</pre>
      </template>
    </DemoCard>

    <DemoCard ref="rotatedLabelCard" title="Rotated Axis Labels" tag="xAxis.rotate">
      <template #code>
        <pre v-pre class="code-block">createChart(el, 'bar', {
  categories: ['North America', 'South America', 'Europe', 'Africa', 'Asia', 'Oceania'],
  series: [{ name: 'Revenue', data: [920, 410, 720, 230, 840, 160] }],
}, { title: 'Revenue by Continent', xAxis: { rotate: 45 } });</pre>
      </template>
    </DemoCard>

    <DemoCard ref="labelIntervalCard" title="Show Every Label" tag="xAxis.labelInterval">
      <template #code>
        <pre v-pre class="code-block">createChart(el, 'bar', {
  categories: ['00:00','01:00', ... '23:00'],
  series: [{ name: 'Requests', data: [120, 90, ...] }],
}, {
  title: 'Hourly Requests',
  xAxis: { labelInterval: 0, rotate: 45 },
});</pre>
      </template>
    </DemoCard>

  </DemoGrid>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { createChart } from '@bndynet/icharts';
import SectionDivider from '../../components/SectionDivider.vue';
import DemoGrid from '../../components/DemoGrid.vue';
import DemoCard from '../../components/DemoCard.vue';

type CardRef = InstanceType<typeof DemoCard>;

const barCard = ref<CardRef>();
const dualAxisBarCard = ref<CardRef>();
const stackedBarCard = ref<CardRef>();
const hbarCard = ref<CardRef>();
const colorByCategoryCard = ref<CardRef>();
const rotatedLabelCard = ref<CardRef>();
const labelIntervalCard = ref<CardRef>();

const barData = {
  categories: ['Q1', 'Q2', 'Q3', 'Q4'],
  series: [
    { name: 'Product A', data: [430, 460, 390, 510] },
    { name: 'Product B', data: [320, 382, 301, 354] },
  ],
};

const hbarData = {
  categories: ['Chrome', 'Firefox', 'Safari', 'Edge', 'Opera'],
  series: [{ name: 'Share %', data: [65, 15, 12, 5, 3] }],
};

const hourlyData = {
  categories: Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}:00`),
  series: [
    {
      name: 'Requests',
      data: [120, 90, 60, 45, 30, 25, 40, 70, 110, 150, 180, 200, 190, 170, 160, 175, 210, 230, 220, 190, 150, 130, 140, 135],
    },
  ],
};

// Auto-disposed on unmount via the sentinel installed inside each chart's
// container — see `LineAreaCharts.vue` for the full note.
onMounted(() => {
  createChart(barCard.value!.chartEl!, 'bar', barData, { title: 'Quarterly Sales' });
  createChart(
    dualAxisBarCard.value!.chartEl!,
    'bar',
    {
      categories: ['Q1', 'Q2', 'Q3', 'Q4'],
      series: [
        { name: 'Revenue', data: [1200, 1500, 1400, 1700] },
        { name: 'Orders', data: [12, 18, 15, 21] },
      ],
    },
    {
      yAxis: [
        { min: 0, max: 2000, interval: 500, splitLine: true, formatLabel: (value) => `$${value}` },
        {
          minInterval: 1, splitNumber: 3,
          axisLine: false, axisTick: false, axisLabel: true, splitLine: false,
        },
      ],
      series: { Orders: { yAxisIndex: 1 } },
    },
  );
  createChart(stackedBarCard.value!.chartEl!, 'bar', barData, { stacked: true, title: 'Stacked Revenue' });
  createChart(hbarCard.value!.chartEl!, 'bar', hbarData, {
    variant: 'horizontal',
    title: 'Browser Share',
    xAxis: { show: false },
    series: { 'Share %': { showLabel: true } },
  });
  createChart(
    colorByCategoryCard.value!.chartEl!,
    'bar',
    {
      categories: ['Chrome', 'Firefox', 'Safari', 'Edge'],
      series: [{ name: 'Share', data: [65, 15, 12, 8] }],
    },
    {
      title: 'Browser Share',
      colorByCategory: true,
      colorMap: {
        Chrome: '#4285F4',
        Firefox: '#FF7139',
        Safari: '#1B88CA',
        Edge: '#0078D7',
      },
    },
  );
  createChart(
    rotatedLabelCard.value!.chartEl!,
    'bar',
    {
      categories: ['North America', 'South America', 'Europe', 'Africa', 'Asia', 'Oceania'],
      series: [{ name: 'Revenue', data: [920, 410, 720, 230, 840, 160] }],
    },
    { title: 'Revenue by Continent', xAxis: { rotate: 45 } },
  );
  createChart(
    labelIntervalCard.value!.chartEl!,
    'bar',
    hourlyData,
    { title: 'Hourly Requests', xAxis: { labelInterval: 0, rotate: 45 } },
  );
});
</script>
