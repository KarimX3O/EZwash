// --- EZWash QR Code & Receipt Image Card Module ---
(function (global) {
  const QR_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  function escapeText(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function generateReceiptQRCode() {
    let code = '';
    const bytes = new Uint8Array(6);
    if (global.crypto && global.crypto.getRandomValues) {
      global.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < 6; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    for (let i = 0; i < 6; i++) {
      code += QR_ALPHABET[bytes[i] % QR_ALPHABET.length];
    }
    return `EZW-${code}`;
  }

  function getReceiptCode(receipt) {
    if (receipt && receipt.qrCode) return receipt.qrCode;
    const id = receipt && receipt.id ? String(receipt.id).trim() : '';
    return id ? `EZW-ID-${id}` : generateReceiptQRCode();
  }

  function normalizePhoneMA(num) {
    const cleaned = String(num || '').replace(/[\s\-()]+/g, '');
    if (!cleaned) return '';
    if (cleaned.startsWith('+')) return cleaned.slice(1);
    if (cleaned.startsWith('0')) return '212' + cleaned.slice(1);
    if (cleaned.startsWith('212')) return cleaned;
    return '212' + cleaned;
  }

  function parseReceiptItems(content) {
    const lines = String(content || '').split('\n').map(l => l.trim()).filter(Boolean);
    return lines.map(line => {
      const parts = line.split('----------------->');
      const leftRaw = parts[0] || line;
      const rightRaw = parts[1] !== undefined ? parts[1].trim() : '';
      const cleanLeft = leftRaw.replace(/\s*\[.*?\]\s*/g, ' ').replace(/\s+/g, ' ').trim();
      return {
        label: cleanLeft,
        price: rightRaw ? `${rightRaw} د` : ''
      };
    });
  }

  function formatPickupDate(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return String(dateStr);
    return d.toLocaleDateString('ar-MA', { weekday: 'long', day: 'numeric', month: 'long' });
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function wrapLines(ctx, text, maxWidth) {
    const words = String(text || '').split(' ');
    const lines = [];
    let current = '';
    for (const w of words) {
      const test = current ? `${current} ${w}` : w;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = w;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    return lines.length ? lines : [''];
  }

  function renderReceiptCardCanvas(receipt) {
    if (typeof global.qrcode !== 'function') {
      throw new Error('مكتبة توليد QR غير محملة.');
    }

    const shopName = localStorage.getItem('shopName') || 'مصبنة البهجة';
    const shopPhone = localStorage.getItem('shopPhone') || '';
    const qrValue = getReceiptCode(receipt);
    const items = parseReceiptItems(receipt.content);
    const pickupText = formatPickupDate(receipt.pickupDate);

    const width = 640;
    const padX = 36;
    const innerW = width - padX * 2;
    const fontFamily = "'Cairo', 'Tahoma', 'Arial', sans-serif";

    // Pre-calculate height with a scratch canvas
    const scratch = document.createElement('canvas').getContext('2d');
    scratch.font = `700 22px ${fontFamily}`;
    let itemsHeight = 0;
    const wrappedItems = items.map(it => {
      const lines = wrapLines(scratch, it.label, innerW - 130);
      const h = Math.max(38, lines.length * 30 + 10);
      itemsHeight += h;
      return { lines, price: it.price, height: h };
    });
    if (wrappedItems.length === 0) itemsHeight = 46;

    const headerH = shopPhone ? 132 : 108;
    const metaH = pickupText ? 148 : 106;
    const totalBoxH = 110;
    const qrBoxSize = 250;
    const qrSectionH = qrBoxSize + 98;
    const height = headerH + 24 + metaH + 20 + 44 + itemsHeight + 24 + totalBoxH + 26 + qrSectionH + 34;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    // Outer background
    ctx.fillStyle = '#eef3f7';
    ctx.fillRect(0, 0, width, height);

    // Card surface
    drawRoundedRect(ctx, 16, 16, width - 32, height - 32, 24);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#d7e3eb';
    ctx.stroke();

    // Header banner (clipped rounded top)
    ctx.save();
    drawRoundedRect(ctx, 16, 16, width - 32, headerH, 24);
    ctx.clip();
    const grad = ctx.createLinearGradient(0, 16, width, 16 + headerH);
    grad.addColorStop(0, '#1a2530');
    grad.addColorStop(1, '#1a6b8a');
    ctx.fillStyle = grad;
    ctx.fillRect(16, 16, width - 32, headerH + 24);
    ctx.restore();
    // Square off bottom edge of header
    ctx.fillStyle = '#1a2530';
    ctx.fillRect(16, 16 + headerH - 22, width - 32, 22);
    const grad2 = ctx.createLinearGradient(0, 16, width, 16 + headerH);
    grad2.addColorStop(0, '#1a2530');
    grad2.addColorStop(1, '#1a6b8a');
    ctx.fillStyle = grad2;
    ctx.fillRect(16, 16 + headerH - 22, width - 32, 22);

    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 32px ${fontFamily}`;
    ctx.fillText(shopName, width / 2, 68);

    if (shopPhone) {
      ctx.font = `700 20px ${fontFamily}`;
      ctx.fillStyle = '#d7eef6';
      ctx.fillText(`📞 ${shopPhone}`, width / 2, 106);
    }

    let y = 16 + headerH + 24;

    // Receipt meta box
    drawRoundedRect(ctx, padX, y, innerW, metaH, 16);
    ctx.fillStyle = '#f5f8fa';
    ctx.fill();
    ctx.strokeStyle = '#e0eaf0';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.fillStyle = '#1a2530';
    ctx.font = `800 22px ${fontFamily}`;
    ctx.fillText(`وصل رقم: #${receipt.id || '----'}`, width - padX - 18, y + 36);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#5a7080';
    ctx.font = `700 20px ${fontFamily}`;
    ctx.fillText(`${receipt.date || ''}`, padX + 18, y + 36);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#2d4252';
    ctx.font = `700 21px ${fontFamily}`;
    const clientLine = receipt.name ? `الزبون: ${receipt.name}` : 'الزبون: —';
    ctx.fillText(clientLine, width - padX - 18, y + 76);

    if (receipt.number) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#5a7080';
      ctx.font = `700 19px ${fontFamily}`;
      ctx.fillText(`${receipt.number}`, padX + 18, y + 76);
    }

    if (pickupText) {
      drawRoundedRect(ctx, padX + 14, y + 96, innerW - 28, 38, 10);
      ctx.fillStyle = '#fef3e7';
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#c8640b';
      ctx.font = `800 19px ${fontFamily}`;
      ctx.fillText(`📅 موعد الاستلام: ${pickupText}`, width / 2, y + 122);
    }

    y += metaH + 20;

    // Items header
    ctx.fillStyle = '#1a6b8a';
    ctx.font = `800 20px ${fontFamily}`;
    ctx.textAlign = 'right';
    ctx.fillText('التفاصيل', width - padX - 8, y + 26);
    ctx.textAlign = 'left';
    ctx.fillText('الثمن', padX + 8, y + 26);

    ctx.strokeStyle = '#cfe0ea';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padX, y + 38);
    ctx.lineTo(width - padX, y + 38);
    ctx.stroke();

    y += 46;

    // Items rows
    if (wrappedItems.length === 0) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#7f8c8d';
      ctx.font = `600 20px ${fontFamily}`;
      ctx.fillText('لا توجد عناصر', width / 2, y + 28);
      y += 46;
    } else {
      wrappedItems.forEach((it, idx) => {
        if (idx % 2 === 1) {
          ctx.fillStyle = '#f9fbfc';
          ctx.fillRect(padX, y - 2, innerW, it.height);
        }
        ctx.textAlign = 'right';
        ctx.fillStyle = '#1a2530';
        ctx.font = `700 21px ${fontFamily}`;
        it.lines.forEach((ln, li) => {
          ctx.fillText(ln, width - padX - 10, y + 26 + li * 30);
        });
        ctx.textAlign = 'left';
        ctx.fillStyle = '#1a6b8a';
        ctx.font = `800 21px ${fontFamily}`;
        ctx.fillText(it.price, padX + 10, y + 26);

        ctx.strokeStyle = '#eef3f6';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padX, y + it.height - 2);
        ctx.lineTo(width - padX, y + it.height - 2);
        ctx.stroke();

        y += it.height;
      });
    }

    y += 18;

    // Total & status box
    drawRoundedRect(ctx, padX, y, innerW, totalBoxH, 16);
    ctx.fillStyle = '#1a2530';
    ctx.fill();

    ctx.textAlign = 'right';
    ctx.fillStyle = '#d3e1ea';
    ctx.font = `700 22px ${fontFamily}`;
    ctx.fillText('المجموع الإجمالي', width - padX - 22, y + 42);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 32px ${fontFamily}`;
    ctx.fillText(`${receipt.total || 0} درهم`, padX + 22, y + 46);

    // Status pills inside total box
    const badges = [];
    if (receipt.paid) {
      badges.push({ text: '✅ تم الدفع', bg: '#1e8449', fg: '#ffffff' });
    } else {
      badges.push({ text: '💷 غير مدفوع', bg: '#c0392b', fg: '#ffffff' });
    }
    if (receipt.fast) {
      badges.push({ text: '⚡ تصبين سريع', bg: '#d68910', fg: '#ffffff' });
    }
    if (receipt.delivered) {
      badges.push({ text: '📦 تم التسليم', bg: '#2980b9', fg: '#ffffff' });
    }

    let bx = width - padX - 22;
    ctx.font = `800 18px ${fontFamily}`;
    badges.forEach(b => {
      const bw = ctx.measureText(b.text).width + 26;
      bx -= bw;
      drawRoundedRect(ctx, bx, y + 64, bw, 32, 16);
      ctx.fillStyle = b.bg;
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.fillStyle = b.fg;
      ctx.fillText(b.text, bx + bw / 2, y + 86);
      bx -= 10;
    });

    y += totalBoxH + 26;

    // QR Code section
    const qrX = (width - qrBoxSize) / 2;
    drawRoundedRect(ctx, qrX, y, qrBoxSize, qrBoxSize, 18);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#1a6b8a';
    ctx.stroke();

    const qr = global.qrcode(0, 'M');
    qr.addData(qrValue);
    qr.make();
    const modules = qr.getModuleCount();
    const quiet = 3;
    const drawArea = qrBoxSize - 24;
    const cell = drawArea / (modules + quiet * 2);
    const ox = qrX + 12 + quiet * cell;
    const oy = y + 12 + quiet * cell;

    ctx.fillStyle = '#000000';
    for (let r = 0; r < modules; r++) {
      for (let c = 0; c < modules; c++) {
        if (qr.isDark(r, c)) {
          ctx.fillRect(
            Math.floor(ox + c * cell),
            Math.floor(oy + r * cell),
            Math.ceil(cell),
            Math.ceil(cell)
          );
        }
      }
    }

    ctx.direction = 'ltr';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#1a2530';
    ctx.font = `900 26px monospace`;
    ctx.fillText(qrValue, width / 2, y + qrBoxSize + 38);

    ctx.direction = 'rtl';
    ctx.fillStyle = '#64748b';
    ctx.font = `700 18px ${fontFamily}`;
    ctx.fillText('قدّم هذه البطاقة عند استلام ملابسك • شكراً على ثقتكم', width / 2, y + qrBoxSize + 72);

    return canvas;
  }

  function canvasToBlob(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(blob => {
        if (blob) resolve(blob);
        else reject(new Error('تعذر إنشاء صورة الوصل.'));
      }, 'image/png');
    });
  }

  function ensureModalStyles() {
    if (document.getElementById('ezw-qr-modal-styles')) return;
    const style = document.createElement('style');
    style.id = 'ezw-qr-modal-styles';
    style.textContent = `
      #ezwQrModal {
        display: none;
        position: fixed;
        inset: 0;
        background: rgba(15, 25, 35, 0.72);
        z-index: 2000;
        align-items: center;
        justify-content: center;
        padding: 14px;
        direction: rtl;
        font-family: 'Cairo', 'Tahoma', 'Arial', sans-serif;
      }
      #ezwQrModal.open { display: flex; }
      .ezw-qr-box {
        background: #ffffff;
        width: 100%;
        max-width: 440px;
        max-height: 92vh;
        overflow-y: auto;
        border-radius: 20px;
        padding: 18px;
        box-shadow: 0 20px 50px rgba(0,0,0,0.3);
        text-align: center;
      }
      .ezw-qr-title {
        font-size: 1.05rem;
        font-weight: 800;
        color: #1a2530;
        margin-bottom: 4px;
      }
      .ezw-qr-sub {
        font-size: 0.8rem;
        color: #64748b;
        margin-bottom: 12px;
      }
      .ezw-qr-preview {
        width: 100%;
        max-width: 320px;
        border-radius: 12px;
        border: 1px solid #d7e3eb;
        box-shadow: 0 4px 14px rgba(0,0,0,0.08);
        margin-bottom: 14px;
      }
      .ezw-qr-actions {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
      }
      .ezw-qr-btn {
        border: none;
        border-radius: 12px;
        padding: 11px 10px;
        font-size: 0.86rem;
        font-weight: 700;
        cursor: pointer;
        font-family: inherit;
      }
      .ezw-qr-btn.full { grid-column: span 2; }
      .ezw-qr-btn.share { background: #16a34a; color: #fff; }
      .ezw-qr-btn.smart-wa { background: #15803d; color: #fff; font-size: 0.92rem; padding: 13px 12px; }
      .ezw-qr-btn.copy { background: #1a6b8a; color: #fff; }
      .ezw-qr-btn.dl { background: #e8f0fe; color: #1a2530; }
      .ezw-qr-btn.vcf { background: #f8fafc; color: #1a2530; border: 1.5px solid #cbd5e1; }
      .ezw-qr-btn.wa-text { background: #eefbf3; color: #15803d; border: 1.5px solid #bbf7d0; }
      .ezw-qr-btn.close { background: #f1f5f9; color: #475569; margin-top: 8px; width: 100%; }
      .ezw-qr-hint {
        font-size: 0.75rem;
        color: #475569;
        background: #f1f5f9;
        border-radius: 10px;
        padding: 7px 10px;
        margin-bottom: 10px;
        line-height: 1.5;
      }
      .ezw-qr-status {
        min-height: 20px;
        font-size: 0.8rem;
        color: #16a34a;
        font-weight: 700;
        margin-top: 8px;
        line-height: 1.6;
      }
      .ezw-qr-status a {
        color: #15803d;
        text-decoration: underline;
        font-weight: 800;
      }
    `;
    document.head.appendChild(style);
  }

  function escapeVCard(str) {
    return String(str || '')
      .replace(/\\/g, '\\\\')
      .replace(/\n/g, '\\n')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .trim();
  }

  function downloadVCard(receipt) {
    const normalizedPhone = normalizePhoneMA(receipt.number);
    if (!normalizedPhone) return false;
    const shopName = localStorage.getItem('shopName') || 'EZWash';
    const rawName = (receipt.name || '').trim() || `زبون #${receipt.id || ''}`.trim();
    const displayName = `${rawName} - ${shopName}`;
    const vcard = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `FN:${escapeVCard(displayName)}`,
      `N:${escapeVCard(displayName)};;;;`,
      `TEL;TYPE=CELL:+${normalizedPhone}`,
      `NOTE:${escapeVCard(`وصل رقم #${receipt.id || ''} | ${getReceiptCode(receipt)}`)}`,
      'END:VCARD'
    ].join('\r\n');
    const blob = new Blob([vcard], { type: 'text/vcard;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ezwash-client-${receipt.id || normalizedPhone}.vcf`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  }

  function downloadBlob(blob, fileName) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function openReceiptCardModal(receipt, options = {}) {
    ensureModalStyles();

    let modal = document.getElementById('ezwQrModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'ezwQrModal';
      modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.remove('open');
      });
      document.body.appendChild(modal);
    }

    const code = getReceiptCode(receipt);
    const canvas = renderReceiptCardCanvas(receipt);
    const dataUrl = canvas.toDataURL('image/png');
    const blob = await canvasToBlob(canvas);
    const fileName = `ezwash-receipt-${receipt.id || 'ticket'}.png`;

    const normalizedPhone = normalizePhoneMA(receipt.number);
    const shopName = localStorage.getItem('shopName') || 'مصبنة البهجة';
    const shortMsg = `السلام عليكم، هذا وصل رقم #${receipt.id || ''} من ${shopName} (الرمز: ${code}). قدّم صورة الوصل عند الاستلام.`;
    const directWaUrl = options.whatsappUrl || (normalizedPhone ? `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(shortMsg)}` : '');

    modal.innerHTML = `
      <div class="ezw-qr-box">
        <div class="ezw-qr-title">🎫 بطاقة الوصل مع QR</div>
        <div class="ezw-qr-sub">الرمز: <strong dir="ltr">${escapeText(code)}</strong> (بدون أي رابط)</div>
        <img class="ezw-qr-preview" src="${dataUrl}" alt="Receipt QR Card" />
        ${directWaUrl ? `<div class="ezw-qr-hint">لإرسال الصورة لرقم غير محفوظ: اضغط الزر الأخضر، ثم اضغط <strong>لصق (Ctrl+V)</strong> داخل محادثة واتساب.</div>` : ''}
        <div class="ezw-qr-actions">
          ${directWaUrl ? `<button class="ezw-qr-btn smart-wa full" id="ezwBtnCopyOpenWa">📋 نسخ الصورة وفتح محادثة الزبون</button>` : ''}
          <button class="ezw-qr-btn share full" id="ezwBtnShare">📲 مشاركة صورة الوصل</button>
          <button class="ezw-qr-btn copy" id="ezwBtnCopy">📋 نسخ الصورة</button>
          <button class="ezw-qr-btn dl" id="ezwBtnDownload">💾 تحميل الصورة</button>
          ${normalizedPhone ? `<button class="ezw-qr-btn vcf full" id="ezwBtnVcf">👤 حفظ الرقم في جهات الاتصال (.vcf)</button>` : ''}
        </div>
        <div class="ezw-qr-status" id="ezwQrStatus"></div>
        <button class="ezw-qr-btn close" id="ezwBtnClose">إغلاق</button>
      </div>
    `;

    const statusEl = modal.querySelector('#ezwQrStatus');
    const setStatus = (msg, isErr = false) => {
      statusEl.style.color = isErr ? '#dc2626' : '#16a34a';
      statusEl.textContent = msg;
    };

    const copyOpenBtn = modal.querySelector('#ezwBtnCopyOpenWa');
    if (copyOpenBtn && directWaUrl) {
      copyOpenBtn.onclick = async () => {
        let copied = false;
        try {
          if (navigator.clipboard && global.ClipboardItem) {
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
            copied = true;
          }
        } catch {
          copied = false;
        }

        if (!copied) {
          downloadBlob(blob, fileName);
        }

        const win = global.open(directWaUrl, '_blank');
        if (!win) {
          statusEl.style.color = '#16a34a';
          const actionMsg = copied
            ? '✅ تم نسخ الصورة! '
            : '✅ تم تحميل الصورة! ';
          statusEl.innerHTML = `${actionMsg}<a href="${escapeText(directWaUrl)}" target="_blank" rel="noopener">اضغط هنا لفتح محادثة الزبون</a> ثم الصق الصورة.`;
        } else {
          setStatus(
            copied
              ? '✅ تم نسخ الصورة وفتح المحادثة — الصقها في واتساب وأرسل!'
              : '✅ تم تحميل الصورة وفتح المحادثة — أرفق الصورة من المعرض وأرسل!'
          );
        }
      };
    }

    modal.querySelector('#ezwBtnShare').onclick = async () => {
      const file = new File([blob], fileName, { type: 'image/png' });
      const text = `وصل رقم #${receipt.id || ''} — الرمز: ${code}`;
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: `وصل #${receipt.id || ''}`, text });
          setStatus('✅ تمت المشاركة بنجاح');
        } catch (err) {
          if (err && err.name !== 'AbortError') {
            setStatus('تعذرت المشاركة، جرّب تحميل الصورة.', true);
          }
        }
      } else {
        setStatus('المشاركة المباشرة غير مدعومة هنا — اضغط "تحميل الصورة" أو "نسخ الصورة".', true);
      }
    };

    modal.querySelector('#ezwBtnCopy').onclick = async () => {
      try {
        if (navigator.clipboard && global.ClipboardItem) {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          setStatus('✅ تم نسخ الصورة — الصقها في واتساب (Ctrl+V)');
        } else {
          throw new Error('Clipboard image unsupported');
        }
      } catch {
        setStatus('النسخ غير مدعوم في هذا المتصفح — اضغط "تحميل الصورة".', true);
      }
    };

    modal.querySelector('#ezwBtnDownload').onclick = () => {
      downloadBlob(blob, fileName);
      setStatus('✅ تم تحميل صورة الوصل');
    };

    const vcfBtn = modal.querySelector('#ezwBtnVcf');
    if (vcfBtn) {
      vcfBtn.onclick = () => {
        if (downloadVCard(receipt)) {
          setStatus('✅ تم تجهيز ملف جهة الاتصال — افتحه لحفظ الرقم.');
        } else {
          setStatus('لا يوجد رقم هاتف صالح في هذا الوصل.', true);
        }
      };
    }

    modal.querySelector('#ezwBtnClose').onclick = () => {
      modal.classList.remove('open');
      if (typeof options.onClose === 'function') options.onClose();
    };

    modal.classList.add('open');
  }

  async function findReceiptByQR(db, rawCode) {
    const cleaned = String(rawCode || '').trim().toUpperCase();
    if (!cleaned) return null;

    const receipts = await new Promise((resolve) => {
      const req = db.transaction('receiptsStore', 'readonly').objectStore('receiptsStore').getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });

    // 1. Exact qrCode match
    let found = receipts.find(r => r.qrCode && String(r.qrCode).trim().toUpperCase() === cleaned);
    if (found) return found;

    // 2. Fallback EZW-ID-XXXX format or plain receipt id
    const stripped = cleaned
      .replace(/^EZW-ID-/, '')
      .replace(/^#/, '')
      .trim();

    found = receipts.find(r => r.id && String(r.id).trim().toUpperCase() === stripped);
    if (found) return found;

    // 3. Match numeric id without leading zeros (e.g., "42" -> "0042")
    if (/^\d+$/.test(stripped)) {
      const padded = stripped.padStart(4, '0');
      found = receipts.find(r => String(r.id || '').trim() === padded);
      if (found) return found;
    }

    return null;
  }

  async function ensureReceiptQRCode(db, receipt) {
    if (!receipt || receipt.qrCode) return receipt;
    receipt.qrCode = generateReceiptQRCode();
    await new Promise((resolve) => {
      const tx = db.transaction('receiptsStore', 'readwrite');
      tx.objectStore('receiptsStore').put(receipt);
      tx.oncomplete = resolve;
      tx.onerror = resolve;
    });
    return receipt;
  }

  // Global listener for 2D USB/Bluetooth HID keyboard scanners (fast burst ending in Enter)
  function setupGlobalScannerListener(onScan) {
    let buffer = '';
    let lastTime = 0;
    document.addEventListener('keydown', (e) => {
      const now = Date.now();
      if (now - lastTime > 120) buffer = '';
      lastTime = now;

      if (e.key === 'Enter') {
        const candidate = buffer.trim();
        buffer = '';
        if (/^EZW-[A-Z0-9-]+$/i.test(candidate)) {
          e.preventDefault();
          onScan(candidate);
        }
        return;
      }

      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        buffer += e.key;
      }
    });
  }

  global.EZWashQR = {
    generateReceiptQRCode,
    getReceiptCode,
    normalizePhoneMA,
    parseReceiptItems,
    renderReceiptCardCanvas,
    openReceiptCardModal,
    findReceiptByQR,
    ensureReceiptQRCode,
    setupGlobalScannerListener
  };
})(window);
