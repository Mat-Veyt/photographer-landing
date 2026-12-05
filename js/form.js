/* YAZZ LAB — lead form + messenger stubs
   Vanilla JS, no dependencies.
   Sending to Google Sheets: see README → «Заявка → Google Таблица». */
(() => {
  'use strict';

  /* ---------------------------------------------------------
     Google Sheets endpoint
     Paste the deployed Apps Script Web App URL here.
     It must end with /exec — NOT /exe, /dev or /edit.
     --------------------------------------------------------- */
  const SHEETS_ENDPOINT = 'https://script.google.com/macros/s/AKfycbxZHrv_eJe1J5166KEJzkjPmJxFFTWNbLcbZL020sJCRsWsGzuHYQmMtBjG_tpW4w7w/exec';
  const ENDPOINT_PATTERN = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;

  const form = document.querySelector('[data-lead-form]');
  const statusEl = document.querySelector('[data-form-status]');
  const toast = document.querySelector('[data-toast]');
  const submitBtn = form ? form.querySelector('[data-submit]') : null;
  const submitLabel = submitBtn ? submitBtn.querySelector('.lead-form__submit-label') : null;
  const submitMarkup = submitLabel ? submitLabel.innerHTML : '';

  let toastTimer = 0;

  /* ---------------------------------------------------------
     Helpers
     --------------------------------------------------------- */

  function showToast(message) {
    if (!toast) return;

    toast.textContent = message;
    toast.classList.remove('is-visible');
    /* Restart the entrance transition if the toast is already visible. */
    void toast.offsetWidth;
    toast.classList.add('is-visible');

    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toast.classList.remove('is-visible');
    }, 3200);
  }

  function showStatus(message, type) {
    if (!statusEl) return;

    statusEl.textContent = message;
    statusEl.classList.remove('is-success', 'is-error');
    if (type) statusEl.classList.add(`is-${type}`);
  }

  function setLoading(loading) {
    if (!submitBtn || !submitLabel) return;

    submitBtn.disabled = loading;
    submitBtn.classList.toggle('is-loading', loading);
    submitLabel.innerHTML = loading ? '<span>Отправляю…</span>' : submitMarkup;
  }

  function getDigits(value) {
    return value.replace(/\D/g, '');
  }

  /* ---------------------------------------------------------
     Messenger stubs
     The buttons keep their real links for no-JS visitors, but in
     the demo they only confirm the sending with a toast.
     --------------------------------------------------------- */

  document.querySelectorAll('[data-messenger]').forEach((link) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      showToast(`Отправлено в ${link.dataset.messenger}`);
    });
  });

  if (!form) return;

  const fields = {
    name: form.querySelector('[name="name"]'),
    phone: form.querySelector('[name="phone"]'),
    date: form.querySelector('[name="date"]'),
    comment: form.querySelector('[name="comment"]'),
    website: form.querySelector('[name="website"]')
  };

  /* Do not offer dates in the past. */
  if (fields.date) {
    const today = new Date();
    const pad = (value) => String(value).padStart(2, '0');
    fields.date.min = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}T00:00`;
  }

  function setError(field, message) {
    if (!field) return;

    field.classList.toggle('is-invalid', Boolean(message));
    field.setAttribute('aria-invalid', message ? 'true' : 'false');

    const errorEl = form.querySelector(`[data-error-for="${field.name}"]`);
    if (errorEl) errorEl.textContent = message || '';
  }

  function validate() {
    let firstInvalid = null;

    const checks = [
      {
        field: fields.name,
        test: () => fields.name.value.trim().length >= 2,
        message: 'Напиши, как к тебе обращаться.'
      },
      {
        field: fields.phone,
        test: () => getDigits(fields.phone.value).length >= 10,
        message: 'Укажи телефон — минимум 10 цифр.'
      },
      {
        field: fields.date,
        test: () => Boolean(fields.date.value),
        message: 'Выбери желаемую дату и время.'
      }
    ];

    checks.forEach(({ field, test, message }) => {
      if (!field) return;

      const isValid = test();
      setError(field, isValid ? '' : message);
      if (!isValid && !firstInvalid) firstInvalid = field;
    });

    if (firstInvalid) firstInvalid.focus({ preventScroll: false });

    return !firstInvalid;
  }

  Object.entries(fields).forEach(([key, field]) => {
    if (!field || key === 'website') return;
    field.addEventListener('input', () => setError(field, ''));
  });

  /* ---------------------------------------------------------
     Sending
     --------------------------------------------------------- */

  async function sendLead(data) {
    const endpoint = SHEETS_ENDPOINT.trim();

    if (!endpoint) {
      const error = new Error('SHEETS_ENDPOINT is empty');
      error.code = 'not-configured';
      throw error;
    }

    if (!ENDPOINT_PATTERN.test(endpoint)) {
      const error = new Error('SHEETS_ENDPOINT has an invalid format');
      error.code = 'invalid-endpoint';
      throw error;
    }

    console.info('[YAZZ LAB] Отправка заявки в Google Таблицу:', data);

    /* URLSearchParams keeps the request simple (no CORS preflight).
       Apps Script reads the values from e.parameter and returns JSON,
       so a real failure is shown instead of a false success. */
    const response = await fetch(endpoint, {
      method: 'POST',
      body: new URLSearchParams(data)
    });

    if (!response.ok) {
      throw new Error(`Apps Script responded with HTTP ${response.status}`);
    }

    let result;
    try {
      result = await response.json();
    } catch (error) {
      throw new Error('Apps Script returned a non-JSON response');
    }

    if (!result || result.ok !== true) {
      throw new Error((result && result.error) || 'Apps Script rejected the lead');
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    showStatus('', null);

    /* Honeypot: a bot filled the hidden field — pretend everything is fine. */
    if (fields.website && fields.website.value) {
      showStatus('Спасибо! Заявка отправлена.', 'success');
      form.reset();
      return;
    }

    if (!validate()) {
      showStatus('Проверь выделенные поля — что-то пропущено.', 'error');
      return;
    }

    const data = {
      name: fields.name.value.trim(),
      phone: fields.phone.value.trim(),
      date: fields.date.value,
      comment: fields.comment ? fields.comment.value.trim() : '',
      page: window.location.href,
      userAgent: navigator.userAgent.slice(0, 300),
      sentAt: new Date().toISOString()
    };

    setLoading(true);
    showStatus('Отправляю заявку…');

    try {
      await sendLead(data);
      showStatus('Спасибо! Заявка отправлена — отвечу лично в течение 15 минут.', 'success');
      form.reset();
    } catch (error) {
      console.error('[YAZZ LAB] Lead form:', error);

      if (error.code === 'not-configured') {
        showStatus('Форма не настроена: укажите SHEETS_ENDPOINT в js/form.js и перезагрузите страницу.', 'error');
      } else if (error.code === 'invalid-endpoint') {
        showStatus('Ошибка в адресе таблицы: URL должен заканчиваться на /exec. Проверьте SHEETS_ENDPOINT в js/form.js.', 'error');
      } else {
        showStatus('Не получилось отправить. Напиши в Telegram или WhatsApp — отвечу лично.', 'error');
      }
    } finally {
      setLoading(false);
    }
  });
})();
