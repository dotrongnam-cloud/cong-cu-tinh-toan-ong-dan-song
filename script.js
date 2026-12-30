const C0 = 299.792458; // Vận tốc ánh sáng trong chân không (mm * GHz)

// Chuyển đổi giữa các Tab
function switchTab(tabId, btnElement) {
  document.querySelectorAll('.tab-content').forEach(sec => sec.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
  document.getElementById(tabId).classList.add('active');
  btnElement.classList.add('active');
}

// Đồng bộ trở kháng sóng Z_TE10 từ Tab 2 sang làm trở kháng tham chiếu Z0 ở Tab 1
function useWaveguideZ0() {
  const zteText = document.getElementById('res-zte').textContent;
  const zteVal = parseFloat(zteText);
  if (!isNaN(zteVal) && zteVal > 0) {
    document.getElementById('vna-z0').value = zteVal.toFixed(2);
    calcVNA();
  }
}

// 1. MODULE ĐO ĐẠC S11, RETURN LOSS (RL), S21, VSWR & TRỞ KHÁNG PHỨC Z_in
function calcVNA() {
  const z0 = parseFloat(document.getElementById('vna-z0').value) || 50;
  const rIn = parseFloat(document.getElementById('vna-rin').value) || 0;
  const xIn = parseFloat(document.getElementById('vna-xin').value) || 0;
  const s21dB = parseFloat(document.getElementById('vna-s21').value) || 0;

  // Hệ số phản xạ phức Gamma = (Z_in - Z_0) / (Z_in + Z_0)
  const numR = rIn - z0;
  const numI = xIn;
  const denR = rIn + z0;
  const denI = xIn;
  const denMagSq = denR * denR + denI * denI;

  const gammaR = (numR * denR + numI * denI) / denMagSq;
  const gammaI = (numI * denR - numR * denI) / denMagSq;

  const gammaMag = Math.min(Math.sqrt(gammaR * gammaR + gammaI * gammaI), 0.999999);
  const gammaAng = Math.atan2(gammaI, gammaR) * (180 / Math.PI);

  // S11 (dB) <= 0 và Return Loss (RL) = -S11 (dB) >= 0
  const s11dB = gammaMag > 1e-6 ? 20 * Math.log10(gammaMag) : -120;
  const returnLossdB = -s11dB;
  const vswr = (1 + gammaMag) / (1 - gammaMag);
  const pReflPct = gammaMag * gammaMag * 100;

  // Dẫn lượng vào Y_in = 1 / Z_in (đổi sang mS)
  const zMagSq = rIn * rIn + xIn * xIn;
  const gIn_mS = zMagSq > 0 ? (rIn / zMagSq) * 1000 : 0;
  const bIn_mS = zMagSq > 0 ? (-xIn / zMagSq) * 1000 : 0;

  // Hiệu suất truyền dẫn từ S21 (dB)
  const s21Pct = Math.pow(10, s21dB / 10) * 100;
  const insertionLossdB = -s21dB;

  document.getElementById('res-gamma').textContent = gammaMag.toFixed(4);
  document.getElementById('res-gamma-ang').textContent = `Góc pha: ${gammaAng.toFixed(1)}°`;
  document.getElementById('res-s11').textContent = `S11: ${s11dB.toFixed(2)} dB`;
  document.getElementById('res-rl').textContent = `Return Loss (RL): ${returnLossdB.toFixed(2)} dB`;
  document.getElementById('res-vswr').textContent = `${vswr.toFixed(2)} : 1`;
  document.getElementById('res-yin').textContent =
    `${gIn_mS.toFixed(2)} ${bIn_mS >= 0 ? '+' : '-'} j${Math.abs(bIn_mS).toFixed(2)}`;
  document.getElementById('res-prefl').textContent = `${pReflPct.toFixed(2)} %`;
  document.getElementById('res-s21-pct').textContent = `${s21Pct.toFixed(1)} %`;
  document.getElementById('res-s21-eval').textContent =
    `Suy hao chèn IL = ${insertionLossdB.toFixed(2)} dB (${s21dB >= -0.8 ? 'Tốt' : 'Suy hao cao'})`;

  const badge = document.getElementById('vna-status');
  if (s11dB <= -15) {
    badge.className = 'status-badge status-good';
    badge.textContent = `Phối hợp trở kháng RẤT TỐT (S11 = ${s11dB.toFixed(1)} dB, RL = ${returnLossdB.toFixed(1)} dB, VSWR = ${vswr.toFixed(2)})`;
  } else if (s11dB <= -10) {
    badge.className = 'status-badge status-warn';
    badge.textContent = `Phối hợp trở kháng ĐẠT YÊU CẦU (S11 = ${s11dB.toFixed(1)} dB, RL = ${returnLossdB.toFixed(1)} dB, VSWR = ${vswr.toFixed(2)})`;
  } else {
    badge.className = 'status-badge status-bad';
    badge.textContent = `CẢNH BÁO: Phản xạ lớn (S11 = ${s11dB.toFixed(1)} dB > -10 dB, VSWR = ${vswr.toFixed(2)})`;
  }
}

// Chọn chuẩn ống dẫn sóng WR
function applyWGPreset() {
  const val = document.getElementById('wg-preset').value;
  if (val === 'custom') return;
  const [a, b, f] = val.split(',').map(Number);
  document.getElementById('wg-a').value = a;
  document.getElementById('wg-b').value = b;
  document.getElementById('wg-f').value = f;
  calcWG();
}

// 2. MODULE ỐNG DẪN SÓNG CHỮ NHẬT & SIW
function calcWG() {
  const a = parseFloat(document.getElementById('wg-a').value) || 22.86;
  const b = parseFloat(document.getElementById('wg-b').value) || 10.16;
  const f = parseFloat(document.getElementById('wg-f').value) || 10.0;
  const er = parseFloat(document.getElementById('wg-er').value) || 1.0;
  const d = parseFloat(document.getElementById('siw-d').value) || 0.8;
  const s = parseFloat(document.getElementById('siw-s').value) || 1.4;

  const fc10 = C0 / (2 * a * Math.sqrt(er));
  const fc20 = C0 / (a * Math.sqrt(er));
  const l0 = C0 / f;
  const lc = 2 * a;

  document.getElementById('res-fc10').textContent = `${fc10.toFixed(3)} GHz`;
  document.getElementById('res-fc20').textContent = `fc(TE20): ${fc20.toFixed(3)} GHz`;
  document.getElementById('res-l0').textContent = `${l0.toFixed(2)} mm`;
  document.getElementById('res-lc').textContent = lc.toFixed(2);

  const badge = document.getElementById('wg-mode-status');

  if (f <= fc10) {
    badge.className = 'status-badge status-bad';
    badge.textContent = `TẮT DẦN (Cutoff): Tần số hoạt động f = ${f} GHz nhỏ hơn tần số cắt fc(TE10) = ${fc10.toFixed(2)} GHz!`;
    document.getElementById('res-lg').textContent = '∞ (Không truyền)';
    document.getElementById('res-zte').textContent = 'Sóng tắt dần';
    return;
  }

  const factor = Math.sqrt(1 - Math.pow(fc10 / f, 2));
  const lg = (l0 / Math.sqrt(er)) / factor;
  const eta = 376.7303 / Math.sqrt(er);
  const zte = eta / factor;

  if (f < fc20) {
    badge.className = 'status-badge status-good';
    badge.textContent = `HOẠT ĐỘNG ĐƠN MỐT TE10 CHUẨN (${fc10.toFixed(2)} GHz < f < ${fc20.toFixed(2)} GHz, BW chuẩn ~40%)`;
  } else {
    badge.className = 'status-badge status-warn';
    badge.textContent = `CẢNH BÁO ĐA MỐT: Tần số f = ${f} GHz vượt quá tần số cắt mốt TE20 (${fc20.toFixed(2)} GHz)`;
  }

  document.getElementById('res-lg').textContent = `${lg.toFixed(2)} mm`;
  document.getElementById('res-zte').textContent = `${zte.toFixed(2)} Ω`;

  // Tính toán SIW và kiểm tra rò rỉ năng lượng qua khe trụ (d < lg/5 và s < 2d)
  const ad = a / Math.sqrt(er);
  const as = ad + (d * d) / (0.95 * s);
  document.getElementById('res-as').textContent = `${as.toFixed(2)} mm`;

  const cond1 = d < lg / 5;
  const cond2 = s < 2 * d;
  const drcEl = document.getElementById('res-siw-drc');
  const drcDetail = document.getElementById('res-siw-detail');
  if (cond1 && cond2) {
    drcEl.textContent = 'Đạt chuẩn chống rò rỉ';
    drcEl.style.color = '#15803d';
    drcDetail.textContent = `d < ${(lg / 5).toFixed(2)} mm (λg/5) & s < ${(2 * d).toFixed(2)} mm (2d)`;
  } else {
    drcEl.textContent = 'Cảnh báo rò rỉ bức xạ!';
    drcEl.style.color = '#dc2626';
    drcDetail.textContent = `Vi phạm: Cần d < ${(lg / 5).toFixed(2)} mm và s < ${(2 * d).toFixed(2)} mm`;
  }

  calcSWA();
  calcCoaxCavity();
}

// 3. MODULE ANTEN MẢNG ỐNG DẪN SÓNG XẺ RÃNH (SWA)
function calcSWA() {
  const a = parseFloat(document.getElementById('wg-a').value) || 22.86;
  const b = parseFloat(document.getElementById('wg-b').value) || 10.16;
  const f = parseFloat(document.getElementById('wg-f').value) || 10.0;
  const er = parseFloat(document.getElementById('wg-er').value) || 1.0;

  const x = parseFloat(document.getElementById('swa-x').value) || 2.5;
  const gnTarget = parseFloat(document.getElementById('swa-gn-target').value) || 0.15;
  const lrRatio = parseFloat(document.getElementById('swa-lr-ratio').value) || 0.464;
  const t = parseFloat(document.getElementById('swa-t').value) || 1.27;

  const fc10 = C0 / (2 * a * Math.sqrt(er));
  if (f <= fc10) return;

  const l0 = C0 / f;
  const lg = (l0 / Math.sqrt(er)) / Math.sqrt(1 - Math.pow(fc10 / f, 2));

  const ss = lg / 2;
  const dEnd1 = lg / 4;
  const dEnd2 = (3 * lg) / 4;

  // Công thức Stevenson chuẩn
  const g0 = 2.09 * (a / b) * (lg / l0);
  const cosTerm = Math.cos((Math.PI * l0) / (2 * lg));
  const sinTerm = Math.sin((Math.PI * x) / a);
  const gStev = g0 * Math.pow(cosTerm, 2) * Math.pow(sinTerm, 2);

  // Công thức Elliott với hệ số chiều dài cộng hưởng Lr/l0 tùy chỉnh (mặc định 0.464)
  const ellTerm = Math.cos((lrRatio * Math.PI * l0) / lg) - Math.cos(lrRatio * Math.PI);
  const gEll = g0 * Math.pow(ellTerm, 2) * Math.pow(sinTerm, 2);

  // Bài toán ngược: Nghịch đảo Stevenson tìm độ lệch tâm x_n từ g_n
  const maxG = g0 * Math.pow(cosTerm, 2);
  let dnText = 'Vượt giới hạn g_max';
  if (gnTarget <= maxG && maxG > 0) {
    const xn = (a / Math.PI) * Math.asin(Math.sqrt(gnTarget / maxG));
    dnText = `${xn.toFixed(3)} mm`;
  }

  // Rãnh xiên trên thành hẹp (Hồi quy thực nghiệm WR-90)
  const thetaDeg = -900.7 * Math.pow(gnTarget, 2) + 237.6 * gnTarget + 2;
  const thetaRad = (thetaDeg * Math.PI) / 180;
  const Lr = lrRatio * l0;
  const depthNarrow = t + Lr - (b * Math.cos(thetaRad)) / 2;

  const thetaNote = document.getElementById('res-swa-theta-note');
  if (gnTarget > 0.25) {
    thetaNote.textContent = 'Cảnh báo: gn > 0.25 vượt ngoài vùng hồi quy thực nghiệm!';
    thetaNote.style.color = '#dc2626';
  } else {
    thetaNote.textContent = 'Hồi quy thực nghiệm WR-90 (hợp lệ khi gn <= 0.25)';
    thetaNote.style.color = '#475569';
  }

  document.getElementById('res-swa-ss').textContent = `${ss.toFixed(2)} mm`;
  document.getElementById('res-swa-dend').textContent = `${dEnd1.toFixed(2)} / ${dEnd2.toFixed(2)} mm`;
  document.getElementById('res-swa-g-stev').textContent = gStev.toFixed(4);
  document.getElementById('res-swa-g-ell').textContent = `Elliott (${lrRatio}λ0): ${gEll.toFixed(4)}`;
  document.getElementById('res-swa-dn').textContent = dnText;
  document.getElementById('res-swa-ws').textContent = (l0 / 20).toFixed(2);
  document.getElementById('res-swa-theta').textContent = `${thetaDeg.toFixed(2)}°`;
  document.getElementById('res-swa-depth').textContent = `${depthNarrow.toFixed(2)} mm`;
}

// 4. MODULE ĐỒNG TRỤC, ỐNG DẪN SÓNG TRÒN & ANTEN PATCH TRÒN
function calcCoaxCavity() {
  const d1 = parseFloat(document.getElementById('coax-d1').value) || 1.27;
  const d2 = parseFloat(document.getElementById('coax-d2').value) || 4.1;
  const erCoax = parseFloat(document.getElementById('coax-er').value) || 2.1;

  // 1. Trở kháng Z0 và tần số cắt mốt bậc cao TE11 cáp đồng trục (tính theo mm và GHz)
  const z0Coax = d2 > d1 ? (138 / Math.sqrt(erCoax)) * Math.log10(d2 / d1) : 0;
  const fcCoax = (2 * C0) / (Math.sqrt(erCoax) * Math.PI * (d1 + d2));

  document.getElementById('res-coax-z0').textContent = `${z0Coax.toFixed(2)} Ω`;
  document.getElementById('res-coax-fc').textContent = `fc(TE11 coax): ${fcCoax.toFixed(2)} GHz (chuẩn mm)`;

  // 2. Ước lượng kích thước Probe chuyển tiếp từ thông số ống chữ nhật Tab 2
  const aWg = parseFloat(document.getElementById('wg-a').value) || 22.86;
  const fWg = parseFloat(document.getElementById('wg-f').value) || 10.0;
  const erWg = parseFloat(document.getElementById('wg-er').value) || 1.0;
  const l0 = C0 / fWg;
  const fc10 = C0 / (2 * aWg * Math.sqrt(erWg));
  if (fWg > fc10) {
    const lg = (l0 / Math.sqrt(erWg)) / Math.sqrt(1 - Math.pow(fc10 / fWg, 2));
    document.getElementById('res-probe-info').textContent =
      `l ≈ ${(l0 / 4).toFixed(2)} mm, d ≈ ${(lg / 4).toFixed(2)} mm`;
  }

  // 3. Tách biệt: Ống dẫn sóng tròn (TE11, TM01) vs Anten Patch vi dải tròn (TM110 có chiều dày h)
  const aRadius = parseFloat(document.getElementById('cav-a').value) || 15.0;
  const hSub = parseFloat(document.getElementById('cav-h').value) || 1.6;
  const erSub = parseFloat(document.getElementById('cav-er').value) || 2.2;

  // 3a. Ống dẫn sóng kim loại hình tròn (Mốt chủ đạo TE11: p'11 = 1.8412, mốt kế tiếp TM01: p01 = 2.4048)
  const fcCircTE11 = (1.8412 * C0) / (2 * Math.PI * aRadius * Math.sqrt(erSub));
  const fcCircTM01 = (2.4048 * C0) / (2 * Math.PI * aRadius * Math.sqrt(erSub));
  document.getElementById('res-cwg-te11').textContent = `${fcCircTE11.toFixed(3)} GHz`;
  document.getElementById('res-cwg-tm01').textContent = `Mốt kế tiếp fc(TM01): ${fcCircTM01.toFixed(3)} GHz`;

  // 3b. Anten Patch / Hốc vi dải hình tròn mốt TM110 có tính hiệu ứng rìa (Fringing effect theo h)
  const fringingTerm =
    1 + ((2 * hSub) / (Math.PI * aRadius * erSub)) * (Math.log((Math.PI * aRadius) / (2 * hSub)) + 1.7726);
  const ae = aRadius * Math.sqrt(Math.max(fringingTerm, 0));
  const frPatchTM110 = (1.8412 * C0) / (2 * Math.PI * ae * Math.sqrt(erSub));

  document.getElementById('res-cav-fr').textContent = `${frPatchTM110.toFixed(3)} GHz`;
  document.getElementById('res-cav-ae').textContent = `Bán kính hiệu dụng ae: ${ae.toFixed(2)} mm`;
}

// Khởi chạy toàn bộ phép tính khi tải trang
window.addEventListener('DOMContentLoaded', () => {
  calcVNA();
  calcWG();
});