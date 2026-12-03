

const LIGHT_PALETTE = ['#4E79A7', '#F28E2B', '#E15759', '#76B7B2', '#59A14F', '#EDC948', '#B07AA1', '#FF9DA7', '#9C755F', '#BAB0AC'];
const DARK_PALETTE  = ['#6D9BC8', '#F5A85B', '#E87678', '#8FC7C2', '#7AB86E', '#F0D666', '#C69AB8', '#FFB5BD', '#B89280', '#CEC4BF'];

const THEMES = {
  light: {
    palette: LIGHT_PALETTE,
    textColor: '#1a1a2e',
    subTextColor: '#6b7280',
    axisLine: '#e5e7eb',
    splitLine: '#f0f1f3',
    tooltipBg: 'rgba(255,255,255,0.97)',
    tooltipBorder: '#e5e7eb',
    tooltipText: '#1a1a2e',
    axisPointer: 'rgba(0,0,0,0.04)'
  },
  dark: {
    palette: DARK_PALETTE,
    textColor: '#e8eaf0',
    subTextColor: '#9aa3b2',
    axisLine: '#2a2f42',
    splitLine: '#1e2230',
    tooltipBg: 'rgba(30,34,48,0.97)',
    tooltipBorder: '#2a2f42',
    tooltipText: '#e8eaf0',
    axisPointer: 'rgba(255,255,255,0.05)'
  }
};

export function createStackedBarChart(container, config) {
  if (!container) throw new Error('createStackedBarChart: 容器元素不存在');
  if (!window.echarts) throw new Error('createStackedBarChart: 请先引入 ECharts');

  let rawData = Array.isArray(config.data) ? config.data : [];
  let mode = config.mode || 'stacked';        // stacked | percent | grouped
  let themeName = config.theme || 'light';
  let legendSelected = {};                     // 保存图例选择状态，切换模式时不丢失

  const chart = echarts.init(container);

  const getCategories = () => [...new Set(rawData.map(d => d.category))];
  const getSubCategories = () => [...new Set(rawData.map(d => d.subCategory))];

  function buildValueMap(data) {
    const m = new Map();
    for (const d of data) m.set(`${d.category}|${d.subCategory}`, d.value);
    return m;
  }

  function toPercentData(data) {
    const totals = new Map();
    for (const d of data) totals.set(d.category, (totals.get(d.category) || 0) + d.value);
    return data.map(d => {
      const t = totals.get(d.category) || 0;
      return { ...d, value: t > 0 ? Number(((d.value / t) * 100).toFixed(2)) : 0 };
    });
  }

  function buildOption() {
    const theme = THEMES[themeName] || THEMES.light;
    const categories = getCategories();
    const subCategories = getSubCategories();
    const displayData = mode === 'percent' ? toPercentData(rawData) : rawData;
    const displayMap = buildValueMap(displayData);
    const rawMap = buildValueMap(rawData);
    const isPercent = mode === 'percent';
    const isGrouped = mode === 'grouped';

    const series = subCategories.map(sub => {
      const s = {
        name: sub,
        type: 'bar',
        barMaxWidth: isGrouped ? 24 : 64,
        emphasis: {
          focus: 'series',
          itemStyle: { shadowBlur: 14, shadowColor: 'rgba(0,0,0,0.18)' }
        },
        itemStyle: { borderRadius: isGrouped ? [4, 4, 0, 0] : 0 },
        data: categories.map(cat => displayMap.get(`${cat}|${sub}`) ?? 0)
      };
      if (!isGrouped) s.stack = 'total';
      return s;
    });

    return {
      color: theme.palette,
      animationDuration: 900,
      animationEasing: 'cubicOut',
      animationDelay: idx => idx * 40,
      textStyle: { fontFamily: 'system-ui, -apple-system, "Segoe UI", "Microsoft YaHei", sans-serif' },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow', shadowStyle: { color: theme.axisPointer } },
        backgroundColor: theme.tooltipBg,
        borderColor: theme.tooltipBorder,
        borderWidth: 1,
        textStyle: { color: theme.tooltipText, fontSize: 12 },
        extraCssText: 'box-shadow: 0 8px 28px rgba(0,0,0,0.14); border-radius: 10px; padding: 10px 12px;',
        formatter: (params) => {
          if (!params || !params.length) return '';
          const cat = params[0].axisValue;
          const totalRaw = rawData.filter(d => d.category === cat).reduce((s, d) => s + d.value, 0);
          const items = params
            .map(p => ({
              name: p.seriesName,
              display: p.value ?? 0,
              raw: rawMap.get(`${cat}|${p.seriesName}`) ?? 0,
              color: p.color
            }))
            .sort((a, b) => b.raw - a.raw);

          const rows = items.map(it => {
            const pct = totalRaw > 0 ? ((it.raw / totalRaw) * 100).toFixed(1) : '0.0';
            const valText = isPercent ? `${it.display.toFixed(1)}%` : `${it.raw.toFixed(1)}`;
            return `<div style="display:flex;align-items:center;gap:8px;margin:3px 0;">
              <span style="width:9px;height:9px;border-radius:2px;background:${it.color};flex-shrink:0;"></span>
              <span style="flex:1;">${it.name}</span>
              <span style="font-variant-numeric:tabular-nums;font-weight:600;">${valText}</span>
              <span style="color:${theme.subTextColor};font-size:11px;min-width:46px;text-align:right;">${pct}%</span>
            </div>`;
          }).join('');

          const totalText = isPercent ? '100%' : totalRaw.toFixed(1);
          return `<div style="font-weight:600;margin-bottom:6px;">${cat}</div>${rows}
            <div style="border-top:1px dashed ${theme.tooltipBorder};margin-top:6px;padding-top:6px;display:flex;justify-content:space-between;font-weight:600;">
              <span>总计</span><span>${totalText}</span>
            </div>`;
        }
      },
      legend: {
        type: 'scroll',
        bottom: 0,
        icon: 'roundRect',
        itemWidth: 12,
        itemHeight: 12,
        itemGap: 14,
        selected: legendSelected,
        textStyle: { color: theme.subTextColor, fontSize: 12 },
        pageIconColor: theme.textColor,
        pageTextStyle: { color: theme.subTextColor }
      },
      grid: { left: '3%', right: '4%', bottom: 64, top: 36, containLabel: true },
      xAxis: {
        type: 'category',
        data: categories,
        axisLine: { lineStyle: { color: theme.axisLine } },
        axisTick: { show: false },
        axisLabel: { color: theme.subTextColor, fontSize: 12, margin: 12 }
      },
      yAxis: {
        type: 'value',
        name: isPercent ? '占比（%）' : (config.yAxisName || '数值'),
        nameTextStyle: { color: theme.subTextColor, padding: [0, 0, 6, 0] },
        max: isPercent ? 100 : undefined,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          color: theme.subTextColor,
          fontSize: 12,
          formatter: isPercent ? '{value}%' : undefined
        },
        splitLine: { lineStyle: { color: theme.splitLine, type: 'dashed' } }
      },
      series
    };
  }

  function apply() {
    chart.setOption(buildOption(), { notMerge: true });
  }

  apply();

  chart.on('legendselectchanged', params => {
    legendSelected = params.selected || {};
    if (typeof config.onLegendChange === 'function') config.onLegendChange(params);
  });

  chart.on('click', params => {
    if (params.componentType !== 'series' || params.seriesType !== 'bar') return;
    chart.dispatchAction({ type: 'downplay', seriesIndex: 'all' });
    chart.dispatchAction({ type: 'highlight', seriesIndex: params.seriesIndex, dataIndex: params.dataIndex });

    const category = params.name;
    const detail = rawData
      .filter(d => d.category === category)
      .sort((a, b) => b.value - a.value);

    if (typeof config.onBarClick === 'function') {
      config.onBarClick({ category, detail });
    }
  });

  const ro = new ResizeObserver(() => chart.resize());
  ro.observe(container);

  return {
    getInstance: () => chart,
    update(newData) {
      rawData = Array.isArray(newData) ? newData : [];
      apply();
    },
    setMode(newMode) {
      if (!['stacked', 'percent', 'grouped'].includes(newMode)) return;
      mode = newMode;
      apply();
    },
    getMode: () => mode,
    setTheme(newTheme) {
      if (!['light', 'dark'].includes(newTheme)) return;
      themeName = newTheme;
      apply();
    },
    getTheme: () => themeName,
    getDataURL(opts = {}) {
      return chart.getDataURL({
        type: 'png',
        pixelRatio: 2,
        backgroundColor: themeName === 'dark' ? '#141726' : '#ffffff',
        ...opts
      });
    },
    resize() { chart.resize(); },
    dispose() {
      ro.disconnect();
      chart.dispose();
    }
  };
}