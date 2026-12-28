(() => {
  'use strict';

  const filter = document.querySelector('form[data-filter]');
  const booking = document.querySelector('form[data-booking]');
  if (!filter && !booking) return;

  const { classes, coaches } = window.IDEAL;
  const groupById = new Map(classes.map(group => [group.id, group]));
  const coachById = new Map(coaches.map(coach => [coach.id, coach.title]));
  const days = ['', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
  const formats = { solo: 'Соло', pair: 'В паре', group: 'В группе', individual: 'Индивидуально' };
  const goals = {
    start: ['kids-early', 'kids-junior', 'kids-middle', 'kids-solo', 'adult-ballroom', 'adult-solo'],
    solo: ['kids-solo', 'adult-solo'],
    compete: ['kids-junior', 'kids-middle', 'kids-solo', 'adult-ballroom', 'adult-solo',
      'sport-middle', 'sport-senior', 'sport-private'],
    practice: ['sport-private', 'sport-practice'],
    online: ['sport-online']
  };
  const benefits = {
    start: 'Можно начать без опыта.',
    solo: 'Партнёр не нужен.',
    compete: 'Можно обсудить подготовку к турнирам.',
    practice: 'Можно отработать свою программу.',
    online: 'Есть видеоуроки и онлайн-встречи.'
  };

  function ageFits(group, choice) {
    if (!choice.age) return true;
    const age = Number(choice.age);
    if (age < 3) return false;
    // 18 — граница навигации по разделам, а не условие зачисления.
    if (group.audience === 'adult') return age >= 18;
    if (group.audience === 'sport') {
      return choice.audience === 'sport' || choice.level === 'sport' || choice.group === group.id ||
        Boolean(choice.coach) || ['online', 'practice'].includes(choice.goal);
    }
    if (group.id === 'kids-solo' && age === 10) return true;
    return age < 18 && age >= group.min && (group.max === null || age <= group.max);
  }

  function slotFits(slot, choice) {
    if (choice.day && !slot.days.includes(Number(choice.day))) return false;
    if (!choice.time) return true;
    if (!slot.start) return false;
    const period = slot.start < '12:00' ? 'morning' : slot.start < '18:00' ? 'afternoon' : 'evening';
    return period === choice.time;
  }

  function fits(group, choice) {
    if (choice.group && group.id !== choice.group) return false;
    if (choice.audience && group.audience !== choice.audience) return false;
    if (choice.format && group.format !== choice.format) return false;
    if (choice.coach && !group.coaches.includes(choice.coach)) return false;
    if (choice.goal && !goals[choice.goal]?.includes(group.id)) return false;
    if (choice.level && group.level !== 'all' && group.level !== choice.level) return false;
    if (choice.level === 'start' && group.audience === 'sport') return false;
    if (choice.level === 'sport' && group.audience !== 'sport') return false;
    if (!ageFits(group, choice)) return false;
    return (!choice.day && !choice.time) || group.times.some(slot => slotFits(slot, choice));
  }

  function reason(group, choice) {
    const parts = [];
    if (group.id === 'kids-solo') {
      parts.push(Number(choice.age) === 10
        ? 'Только после уточнения. В перечне указано 10+, в описании группы — 11+. Уточните приём в 10 лет.'
        : 'Для подростков от 11 лет. В 10 лет приём нужно уточнить.');
    } else if (group.audience === 'kids') {
      parts.push(`Для детей ${group.min}–${group.max} лет.`);
    } else if (group.audience === 'adult') {
      parts.push('Для взрослых, можно начать с нуля.');
    } else if (group.id === 'sport-middle' || group.id === 'sport-senior') {
      parts.push('Группу по классу пары определяет руководитель после собеседования. Для класса C рассматривают обе группы.');
    } else {
      parts.push(group.id === 'sport-private' ? 'Для пары с опытом, по согласованию с тренером.'
        : group.id === 'sport-practice' ? 'Для самостоятельной работы без тренера.'
        : 'Для танцоров и педагогов, дистанционно.');
    }
    if (choice.age && group.audience === 'sport') {
      parts.push('Условия по возрасту уточните в клубе.');
    }
    if (choice.goal && !(group.audience === 'adult' && choice.goal === 'start')) {
      parts.push(benefits[choice.goal]);
    } else if (!choice.goal && choice.level === 'start' && group.audience === 'kids') {
      parts.push('Подходит для начала занятий.');
    }
    if (choice.format && group.id !== 'sport-practice') parts.push(formats[group.format] + '.');
    if (choice.coach) parts.push(`Ведёт ${coachById.get(choice.coach)}.`);
    if (choice.day || choice.time) {
      const starts = group.times.filter(slot => slotFits(slot, choice)).map(slot => {
        const labels = choice.day ? days[choice.day] : slot.days.map(day => days[day]).join(', ');
        return `${labels} в ${slot.start}`;
      });
      parts.push('Начало — ' + starts.join(' · ') + '.');
    }
    const missing = [];
    if (!group.times.length) missing.push('время');
    else if (group.times.some(slot => !slot.end)) missing.push('время окончания');
    if (!group.coaches.length && group.id !== 'sport-practice') missing.push('имя тренера');
    if (missing.length) parts.push('Уточните ' + missing.join(' и ') + ' в клубе.');
    return parts.join(' ');
  }

  function setURL(url, push) {
    if (url.href === location.href || location.protocol === 'file:') return;
    if (push) history.pushState(null, '', url.href);
    else history.replaceState(null, '', url.href);
  }

  function connectFilter(form) {
    const fields = [...form.querySelectorAll('select[name], input[name="age"]')];
    const age = form.elements.age;
    const count = document.querySelector('[data-count]');
    const empty = document.querySelector('[data-empty]');
    const alternative = document.createElement('p');
    empty.append(alternative);
    const results = [...document.querySelectorAll('[data-result]')];
    form.noValidate = true;
    form.autocomplete = 'off';
    count.id ||= 'filter-count';

    function address(choice) {
      const url = new URL(location.href);
      for (const { name } of fields) {
        if (choice[name]) url.searchParams.set(name, choice[name]);
        else url.searchParams.delete(name);
      }
      return url;
    }

    function suggest(choice) {
      alternative.replaceChildren();
      if (choice.age && Number(choice.age) < 3) {
        alternative.textContent = 'Самые младшие группы на сайте — с трёх лет. ';
      } else {
        const changes = [
          ['time', 'Посмотреть любое время'], ['day', 'Посмотреть другие дни'],
          ['day time', 'Посмотреть занятия без ограничения по времени'],
          ['coach', 'Посмотреть варианты без выбора тренера'],
          ['group', 'Посмотреть другие направления'], ['format', 'Рассмотреть все форматы'],
          ['goal', 'Посмотреть программы с другими целями'], ['level', 'Посмотреть все уровни']
        ];
        for (const [remove, label] of changes) {
          const keys = remove.split(' ');
          if (!keys.every(name => choice[name])) continue;
          const broader = { ...choice };
          for (const name of keys) delete broader[name];
          const matches = classes.filter(group => fits(group, broader));
          if (!matches.length) continue;
          const link = document.createElement('a');
          link.href = address(broader).href;
          link.textContent = `${label} (${matches.length})`;
          alternative.append(link, '. ');
          break;
        }
      }
      const contact = document.createElement('a');
      contact.href = 'contacts.html';
      contact.textContent = 'Уточнить условия в клубе';
      alternative.append(contact);
    }

    function update(message = '', push = false) {
      const choice = Object.fromEntries(fields.map(field => [field.name, field.value]));
      const badAge = !age.validity.valid || (choice.age && !/^\d{1,3}$/.test(choice.age));
      age.setAttribute('aria-invalid', String(Boolean(badAge)));
      if (badAge) age.setAttribute('aria-errormessage', count.id);
      else age.removeAttribute('aria-errormessage');
      let shown = 0;
      let checkAge = false;
      for (const node of results) {
        const group = groupById.get(node.dataset.result);
        node.hidden = Boolean(badAge || !group || !fits(group, choice));
        if (node.hidden) continue;
        shown++;
        checkAge ||= group.id === 'kids-solo' && Number(choice.age) === 10;
        node.querySelector('[data-reason]').textContent = reason(group, choice);
        for (const slot of node.querySelectorAll('[data-slot]')) {
          const entry = group.times[Number(slot.dataset.slot)];
          slot.hidden = Boolean(entry && !slotFits(entry, choice));
        }
      }
      empty.hidden = Boolean(badAge || shown);
      if (badAge) {
        count.textContent = 'Укажите возраст целым числом от 1 до 100 или оставьте поле пустым.';
        return false;
      }
      if (!shown) suggest(choice);
      const summary = !shown ? 'Точных совпадений нет.'
        : checkAge ? 'Соло-латина в 10 лет — только после уточнения.'
        : Object.values(choice).some(Boolean) ? `Найдено вариантов — ${shown}.`
        : `Все варианты — ${shown}. Выберите условия для подбора.`;
      count.textContent = [message, summary].filter(Boolean).join(' ');
      if (push) setURL(address(choice), true);
      return true;
    }

    function restore() {
      const params = new URLSearchParams(location.search);
      let invalid = false;
      for (const field of fields) {
        const requested = params.get(field.name) || '';
        field.value = requested;
        if (field.value !== requested) {
          invalid = true;
          field.value = '';
        }
      }
      update(invalid ? 'Часть условий из ссылки недоступна. Проверьте выбор.' : '');
    }

    form.addEventListener('input', () => update());
    form.addEventListener('change', () => update('', true));
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!update('', true)) return age.focus();
      count.tabIndex = -1;
      count.focus();
    });
    form.addEventListener('reset', event => {
      event.preventDefault();
      for (const field of fields) field.value = '';
      update('Условия сброшены.', true);
    });
    window.addEventListener('popstate', () => setTimeout(restore, 0));
    window.addEventListener('pageshow', event => { if (event.persisted) restore(); });
    restore();
  }

  function bookingError(field) {
    const value = field.value.trim();
    switch (field.name) {
      case 'group':
        if (value !== 'rent' && !groupById.has(value)) return 'Выберите занятие или аренду зала.';
        break;
      case 'person':
        if (!value) return 'Укажите имя.';
        if (value.length > 100 || !/^\p{L}[\p{L}\p{M} ’'‑-]*$/u.test(value)) {
          return 'Укажите имя буквами, до 100 символов.';
        }
        break;
      case 'phone': {
        if (!value) return 'Укажите телефон.';
        const digits = value.replace(/\D/g, '');
        const valid = value.startsWith('+') ? /^[1-9]\d{9,14}$/.test(digits) : /^(?:[78])?\d{10}$/.test(digits);
        if (!valid || (value.startsWith('+7') && digits.length !== 11) ||
            !/^\+?[\d\s()–-]+$/.test(value) || /^(\d)\1+$/.test(digits)) {
          return 'Проверьте номер. Например, +7 900 123-45-67.';
        }
        break;
      }
      case 'email':
        if (value && (!field.validity.valid || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value))) {
          return 'Проверьте адрес почты или оставьте это поле пустым.';
        }
        break;
      case 'consent':
        if (!field.checked) return 'Подтвердите согласие на локальную проверку.';
        break;
    }
    return '';
  }

  function connectBooking(form) {
    const fields = ['group', 'person', 'phone', 'email', 'consent'].map(name => form.elements[name]);
    const status = document.querySelector('[data-status]');
    form.autocomplete = 'off';
    form.noValidate = true;

    function announce(text, state = '') {
      status.dataset.state = state;
      status.textContent = text;
    }

    function showError(field, error) {
      const note = document.querySelector(`[data-error="${field.name}"]`);
      note.id ||= 'error-' + field.name;
      const ids = new Set((field.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
      ids.add(note.id);
      field.setAttribute('aria-describedby', [...ids].join(' '));
      if (error) field.setAttribute('aria-invalid', 'true');
      else field.removeAttribute('aria-invalid');
      note.textContent = error;
      note.hidden = !error;
    }

    form.addEventListener('submit', event => {
      event.preventDefault();
      let first;
      for (const field of fields) {
        const error = bookingError(field);
        showError(field, error);
        if (error && !first) first = field;
      }
      if (first) {
        announce('Проверьте отмеченные поля. Данные не отправлены.', 'error');
        first.focus();
        return;
      }
      announce('Проверка пройдена. Данные не отправлены. Для записи свяжитесь с клубом.', 'success');
    });

    form.addEventListener('input', event => {
      const field = event.target;
      if (field.hasAttribute('aria-invalid')) showError(field, bookingError(field));
      if (status.textContent) announce('');
    });
    form.addEventListener('reset', () => {
      for (const field of fields) showError(field, '');
      announce('Форма очищена.');
      const url = new URL(location.href);
      url.searchParams.delete('group');
      setURL(url, false);
    });

    function preselect() {
      const group = new URLSearchParams(location.search).get('group');
      form.elements.group.value = group || '';
      if (group && form.elements.group.value !== group) {
        form.elements.group.value = '';
        announce('Такого варианта нет в списке. Выберите занятие или аренду зала.', 'error');
      }
    }

    window.addEventListener('pagehide', () => {
      for (const field of fields) {
        if (field.type === 'checkbox') field.checked = false;
        else field.value = '';
        showError(field, '');
      }
      announce('');
    });
    window.addEventListener('pageshow', event => { if (event.persisted) preselect(); });
    preselect();
  }

  if (filter) connectFilter(filter);
  if (booking) connectBooking(booking);
})();
