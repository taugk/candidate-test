"use strict";

/** ============================ Analysis Plotter Final ============================ */

class AnalysisPlotter {
  constructor(containerId, type = "default") {
    this.canvas = document.getElementById(containerId);
    this.chart = null;
    this.type = type; // deflection | shear | moment
  }

  plot(data) {
    const beam = data.beam;
    const equation = data.equation;

    const L1 = beam.primarySpan;
    const L2 = beam.secondarySpan || 0;
    const totalL = L1 + L2;

    let labels = [];
    let values = [];

    // Menggunakan resolusi per span agar transisi di titik tengah (tumpuan) tajam
    const resolution = 100;

    /** * Helper untuk memproses x dan memasukkannya ke array chart
     */
    const addPoint = (x) => {
      let result = equation(x);
      labels.push(x.toFixed(2));

      if (typeof result === "number") {
        // DEFLECTION: Kalikan 1e3 jika satuan dalam meter ke mm
        // Sesuaikan multiplier (1e9 atau 1e3) dengan unit input EI Anda
        values.push(result * 1000);
      } else {
        // SHEAR & MOMENT
        values.push(result.y);
      }
    };

    // Loop Span 1
    for (let i = 0; i <= resolution; i++) {
      addPoint((L1 / resolution) * i);
    }

    // Loop Span 2 (Jika ada)
    if (L2 > 0) {
      for (let i = 1; i <= resolution; i++) {
        addPoint(L1 + (L2 / resolution) * i);
      }
    }

    if (this.chart) this.chart.destroy();

    // Mapping Judul & Label
    const config = {
      deflection: {
        title: "Deflection Diagram",
        unit: "Deflection (mm)",
        color: "#ff0000",
      },
      shear: {
        title: "Shear Force Diagram",
        unit: "Shear Force (kN)",
        color: "#ff0000",
      },
      moment: {
        title: "Bending Moment Diagram",
        unit: "Bending Moment (kNm)",
        color: "#ff0000",
      },
      default: { title: "Result", unit: "Value", color: "#ff0000" },
    };

    const ui = config[this.type] || config.default;

    this.chart = new Chart(this.canvas, {
      type: "line",
      data: {
        labels: labels,
        datasets: [
          {
            label: ui.title,
            data: values,
            borderColor: ui.color,
            backgroundColor: "rgba(200, 200, 200, 0.3)", // Gray shading seperti di gambar
            borderWidth: 2,
            fill: true,
            tension: this.type === "shear" ? 0 : 0.4, // Shear kaku (linear), Moment/Deflection melengkung
            pointRadius: 0, // Sembunyikan titik agar garis bersih
            pointHitRadius: 10,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          title: { display: true, text: ui.title },
          legend: { display: false },
        },
        scales: {
          x: {
            title: { display: true, text: "Span (m)" },
            grid: { color: "rgba(0,0,0,0.05)" },
          },
          y: {
            title: { display: true, text: ui.unit },
            grid: { color: "rgba(0,0,0,0.05)" },
            // Opsional: Untuk momen biasanya posisi 0 ada di tengah
            beginAtZero: false,
          },
        },
      },
    });
  }
}
