import React, { useEffect, useRef, useState } from 'react';
import Chart from 'chart.js/auto';

function useIsDarkMode(): boolean {
  const [isDark, setIsDark] = useState(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark'),
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const obs = new MutationObserver(() => {
      setIsDark(root.classList.contains('dark'));
    });
    obs.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

  return isDark;
}

interface BarComparisonChartProps {
  labels: string[];
  datasets: Array<{
    label: string;
    data: number[];
    backgroundColor: string;
  }>;
  height?: number;
}

export const BarComparisonChart: React.FC<BarComparisonChartProps> = ({
  labels,
  datasets,
  height = 260,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);
  const isDark = useIsDarkMode();

  useEffect(() => {
    if (!canvasRef.current) return;
    if (chartRef.current) {
      chartRef.current.destroy();
    }

    const tickColor = isDark ? '#D6D3D1' : '#475569';
    const gridColor = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.06)';

    chartRef.current = new Chart(canvasRef.current, {
      type: 'bar',
      data: {
        labels,
        datasets: datasets.map((ds) => ({
          ...ds,
          borderRadius: 4,
          borderSkipped: false,
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color: tickColor,
              boxWidth: 12,
              font: { family: 'Public Sans', size: 12 },
            },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: { color: tickColor },
            grid: { color: gridColor },
          },
          x: {
            ticks: { color: tickColor },
            grid: { display: false },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [labels, datasets, isDark]);

  return (
    <div style={{ height }}>
      <canvas ref={canvasRef} />
    </div>
  );
};

interface ForecastLineChartProps {
  labels: string[];
  historicalValues: Array<number | null>;
  forecastValues: Array<number | null>;
  height?: number;
}

export const ForecastLineChart: React.FC<ForecastLineChartProps> = ({
  labels,
  historicalValues,
  forecastValues,
  height = 270,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);
  const isDark = useIsDarkMode();

  useEffect(() => {
    if (!canvasRef.current) return;
    if (chartRef.current) {
      chartRef.current.destroy();
    }

    const tickColor = isDark ? '#D6D3D1' : '#475569';
    const gridColor = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.06)';
    const historicalStroke = isDark ? '#E7E5E4' : '#0F172A';
    const historicalFill = isDark ? 'rgba(231, 229, 228, 0.10)' : 'rgba(15, 23, 42, 0.08)';
    const forecastStroke = isDark ? '#F87171' : '#B91C1C';
    const forecastFill = isDark ? 'rgba(248, 113, 113, 0.14)' : 'rgba(185, 28, 28, 0.08)';

    chartRef.current = new Chart(canvasRef.current, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Historical Demand (Units)',
            data: historicalValues,
            borderColor: historicalStroke,
            backgroundColor: historicalFill,
            tension: 0.3,
            fill: true,
            pointRadius: 4,
          },
          {
            label: 'Projected Demand Estimate (OLS + Seasonal)',
            data: forecastValues,
            borderColor: forecastStroke,
            backgroundColor: forecastFill,
            borderDash: [6, 4],
            tension: 0.3,
            fill: true,
            pointRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color: tickColor,
              boxWidth: 12,
              font: { family: 'Public Sans', size: 12 },
            },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: { color: tickColor },
            grid: { color: gridColor },
          },
          x: {
            ticks: { color: tickColor },
            grid: { display: false },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [labels, historicalValues, forecastValues, isDark]);

  return (
    <div style={{ height }}>
      <canvas ref={canvasRef} />
    </div>
  );
};
