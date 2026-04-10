"use strict";

/** ============================ Beam Analysis Data Type ============================ */

class Material {
  constructor(name, properties) {
    this.name = name;
    this.properties = properties; // { EI: number }
  }
}

class Beam {
  constructor(primarySpan, secondarySpan, material) {
    this.primarySpan = primarySpan;
    this.secondarySpan = secondarySpan || 0;
    this.material = material;
  }
}

/** ============================ Beam Analysis Class ============================ */

class BeamAnalysis {
  constructor() {
    this.analyzer = {
      "simply-supported": new BeamAnalysis.analyzer.simplySupported(),
      "two-span-unequal": new BeamAnalysis.analyzer.twoSpanUnequal(),
    };
  }

  getDeflection(beam, load, condition) {
    const analyzer = this.analyzer[condition];

    if (!analyzer) throw new Error("Invalid condition");

    return {
      beam,
      load,
      equation: analyzer.getDeflectionEquation(beam, load),
    };
  }

  getBendingMoment(beam, load, condition) {
    const analyzer = this.analyzer[condition];

    if (!analyzer) throw new Error("Invalid condition");

    return {
      beam,
      load,
      equation: analyzer.getBendingMomentEquation(beam, load),
    };
  }

  getShearForce(beam, load, condition) {
    const analyzer = this.analyzer[condition];

    if (!analyzer) throw new Error("Invalid condition");

    return {
      beam,
      load,
      equation: analyzer.getShearForceEquation(beam, load),
    };
  }
}

/** ============================ Analyzer ============================ */

BeamAnalysis.analyzer = {};

/** ============================ SIMPLY SUPPORTED ============================ */

BeamAnalysis.analyzer.simplySupported = class {
  // Step 3a: Deflection
  getDeflectionEquation(beam, load) {
    const L = beam.primarySpan;
    const w = load;
    const EI = beam.material.properties.EI;

    // Mengambil j2 dari input sistem (properti beam)
    // Jika j2 ada di tempat lain, sesuaikan path-nya (misal: beam.input.j2)
    const j2 = beam.j2 || 1;

    return function (x) {
      // Rumus: -((w*x)/(24*EI)) * (L^3 - 2*L*x^2 + x^3) * j2 * 1000
      const term1 = (w * x) / (24 * EI);
      const term2 = Math.pow(L, 3) - 2 * L * Math.pow(x, 2) + Math.pow(x, 3);

      return -term1 * term2 * j2 * 1000;
    };
  }

  // Step 2a: Bending Moment
  getBendingMomentEquation(beam, load) {
    const L = beam.primarySpan;
    const w = load;

    return function (x) {
      // Rumus: ((w*x/2)*(L-x)) * -1
      const y = ((w * x) / 2) * (L - x) * -1;
      return { x, y };
    };
  }

  // Step 1a: Shear Force
  getShearForceEquation(beam, load) {
    const L = beam.primarySpan;
    const w = load;

    return function (x) {
      // Rumus: w * ((L/2) - x)
      const y = w * (L / 2 - x);
      return { x, y };
    };
  }
};

/** ============================ TWO SPAN UNEQUAL ============================ */

BeamAnalysis.analyzer.twoSpanUnequal = class {
  getMb(L1, L2, w) {
    // Momen di tumpuan tengah (M1 pada gambar)
    return -(w * (Math.pow(L1, 3) + Math.pow(L2, 3))) / (8 * (L1 + L2));
  }

  getDeflectionEquation(beam, load) {
    const L1 = beam.primarySpan;
    const L2 = beam.secondarySpan;
    const w = load;
    const EI = beam.material.properties.EI;
    const j2 = beam.j2 || 1; // Mengambil j2 dari input sistem
    const Mb = this.getMb(L1, L2, w);

    // Hitung Reaksi untuk rumus defleksi
    const R1 = (w * L1) / 2 + Mb / L1;
    const R3 = (w * L2) / 2 + Mb / L2;
    const R2 = w * (L1 + L2) - R1 - R3;

    return (x) => {
      let y;
      // Konversi EI sesuai gambar (EI / 1000^3)
      const adjustedEI = EI / Math.pow(1000, 3);

      if (x <= L1) {
        // Bentang 1 (Delta 1 dari gambar)
        const term1 = x / (24 * adjustedEI);
        const term2 =
          4 * R1 * Math.pow(x, 2) -
          w * Math.pow(x, 3) +
          w * Math.pow(L1, 3) -
          4 * R1 * Math.pow(L1, 2);
        y = term1 * term2 * 1000 * j2;
      } else {
        // Bentang 2 (Delta 2 dari gambar)
        // x di sini adalah x total dari titik nol kiri
        const termA = ((R1 * x) / 6) * (Math.pow(x, 2) - Math.pow(L1, 2));
        const termB =
          ((R2 * x) / 6) * (Math.pow(x, 2) - 3 * L1 * x + 3 * Math.pow(L1, 2));
        const termC = (R2 * Math.pow(L1, 3)) / 6;
        const termD = ((w * x) / 24) * (Math.pow(x, 3) - Math.pow(L1, 3));

        y = (termA + termB - termC - termD) * (1 / adjustedEI) * 1000 * j2;
      }
      return y;
    };
  }

  getBendingMomentEquation(beam, load) {
    const L1 = beam.primarySpan;
    const L2 = beam.secondarySpan;
    const w = load;
    const Mb = this.getMb(L1, L2, w);
    const R1 = (w * L1) / 2 + Mb / L1;
    const R3 = (w * L2) / 2 + Mb / L2;
    const R2 = w * (L1 + L2) - R1 - R3;

    return (x) => {
      let y;
      if (x <= L1) {
        // M = R1*x - 1/2*w*x^2 (Hasil positif ke atas sesuai gambar)
        y = R1 * x - 0.5 * w * Math.pow(x, 2);
      } else {
        // M = R1*x + R2*(x - L1) - 1/2*w*x^2
        y = R1 * x + R2 * (x - L1) - 0.5 * w * Math.pow(x, 2);
      }
      return { x, y: y };
    };
  }

  getShearForceEquation(beam, load) {
    const L1 = beam.primarySpan;
    const L2 = beam.secondarySpan;
    const L_total = L1 + L2;
    const w = load;
    const Mb = this.getMb(L1, L2, w);

    const R1 = (w * L1) / 2 + Mb / L1;
    const R3 = (w * L2) / 2 + Mb / L2;
    const R2 = w * (L1 + L2) - R1 - R3;

    return (x) => {
      let y;
      if (x === 0) {
        y = R1;
      } else if (x < L1) {
        y = R1 - w * x;
      } else if (x === L1) {
        // Sisi kanan tumpuan tengah (V3 pada diagram)
        y = R1 + R2 - w * L1;
      } else if (x < L_total) {
        y = R1 + R2 - w * x;
      } else {
        y = R1 + R2 - w * L_total;
      }
      return { x, y };
    };
  }
};
