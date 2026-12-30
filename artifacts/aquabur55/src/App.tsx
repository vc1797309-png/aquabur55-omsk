import { useMemo, useState, type FormEvent } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useCreateAquaburLead } from '@workspace/api-client-react';
import type { AquaburLeadInput } from '@workspace/api-client-react';
import {
  ArrowDown, ArrowRight, Check, Clipboard, FileCheck2, Gauge, MapPin, Waves, X,
} from 'lucide-react';
import { extras, districts, formatRubles, pipes } from './data/service';
import './index.css';

const queryClient = new QueryClient();

type DistrictId = (typeof districts)[number]['id'];
type PipeId = (typeof pipes)[number]['id'];
type ExtraId = (typeof extras)[number]['id'];
type ContactMethod = 'max' | 'email';

function Landing() {
  const [district, setDistrict] = useState<DistrictId>('pushkino-podgorodka');
  const [depth, setDepth] = useState(28);
  const [pipe, setPipe] = useState<PipeId>('pvc125');
  const [selectedExtras, setSelectedExtras] = useState<ExtraId[]>([]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [contactMethod, setContactMethod] = useState<ContactMethod>('max');
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [submission, setSubmission] = useState<{
    delivery: 'email' | 'demo_log'; message: string; maxMessage: string; maxContactUrl: string | null;
  } | null>(null);
  const createLead = useCreateAquaburLead();

  const calculation = useMemo(() => {
    const pipeData = pipes.find((item) => item.id === pipe) ?? pipes[0];
    const extrasData = extras.filter((item) => selectedExtras.includes(item.id));
    const pipeCost = depth * pipeData.rate;
    const extrasCost = extrasData.reduce((sum, item) => sum + item.price, 0);
    return { pipeData, extrasData, pipeCost, extrasCost, total: pipeCost + extrasCost };
  }, [depth, pipe, selectedExtras]);

  const currentDistrict = districts.find((item) => item.id === district) ?? districts[0];

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const toggleExtra = (id: ExtraId) => {
    setSelectedExtras((current) => current.includes(id)
      ? current.filter((entry) => entry !== id)
      : [...current, id]);
  };

  const preparedMessage = `Здравствуйте! Хочу обсудить бурение скважины: ${currentDistrict.label}, ориентир ${depth} м. Предварительный расчёт ${formatRubles(calculation.total)}.`;

  const copyAndOpenMax = async (text = submission?.maxMessage || preparedMessage, url = submission?.maxContactUrl || 'https://max.ru/') => {
    window.open(url, '_blank', 'noopener,noreferrer');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setError('Не удалось скопировать текст автоматически. Выделите и скопируйте его вручную.');
    }
  };

  const submitLead = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (!name.trim() || phone.trim().length < 7) {
      setError('Укажите имя и номер телефона для обратной связи.');
      return;
    }
    if (contactMethod === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Проверьте адрес электронной почты.');
      return;
    }
    if (!privacyAccepted) {
      setError('Нужно подтвердить ознакомление с проектом политики обработки данных.');
      return;
    }
    const body: AquaburLeadInput = {
      name: name.trim(),
      phone: phone.trim(),
      district,
      depth,
      pipe,
      options: selectedExtras,
      estimatedPrice: calculation.total,
      contactMethod,
      ...(email.trim() ? { email: email.trim() } : {}),
      privacyAccepted,
      website_url: String(new FormData(event.currentTarget).get('website_url') || ''),
    };
    createLead.mutate({ data: body }, {
      onSuccess: (response) => {
        if (response.accepted) {
          setSubmission({
            delivery: response.delivery,
            message: response.message,
            maxMessage: response.maxMessage,
            maxContactUrl: response.maxContactUrl,
          });
        } else {
          setError(response.message || 'Не получилось отправить заявку. Попробуйте ещё раз.');
        }
      },
      onError: () => setError('Не удалось отправить заявку. Проверьте соединение и попробуйте ещё раз.'),
    });
  };

  return (
    <div className="site-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="АкваБур 55 — наверх">
          <span className="brand-mark">АБ</span>
          <span>АКВАБУР <small>ОМСКАЯ ОБЛАСТЬ · 55</small></span>
        </a>
        <nav className="navlinks" aria-label="Основная навигация">
          <a href="#estimate">Расчёт</a><a href="#equipment">Техника</a><a href="#process">Как работаем</a><a href="#areas">География</a>
        </nav>
        <button className="top-cta" onClick={() => scrollTo('lead-form')} data-testid="button-header-request">
          Обсудить участок <ArrowRight size={14} />
        </button>
      </header>

      <main>
        <section className="hero" id="top">
          <div className="hero-copy">
            <div className="eyebrow">Скважины для дома и дачи · Омск и рядом</div>
            <h1>Вода на участке.<br /><span>Без сюрпризов</span><br />во дворе.</h1>
            <p>Сначала разбираемся в грунте и подъезде к участку. Потом бурим, аккуратно работаем по двору и передаём паспорт скважины.</p>
            <div className="hero-actions">
              <a href="#estimate" className="button-primary" data-testid="link-hero-estimate">Прикинуть стоимость <ArrowRight size={15} /></a>
              <a href="#process" className="button-outline" data-testid="link-hero-process">Как проходит работа <ArrowDown size={14} /></a>
            </div>
            <div className="hero-stats">
              <div className="hero-stat"><strong>15–80 м</strong><small>глубина по задаче</small></div>
              <div className="hero-stat"><strong>6 зон</strong><small>вокруг Омска</small></div>
              <div className="hero-stat"><strong>По месту</strong><small>смотрим подъезд и грунт</small></div>
            </div>
          </div>
          <aside className="hero-aside" aria-label="Что важно до начала работ">
            <div className="aside-label">До начала бурения</div>
            <div className="aside-row"><span>Обсудим подъезд</span><strong>до выезда</strong></div>
            <div className="aside-row"><span>Согласуем глубину</span><strong>по району</strong></div>
            <div className="aside-row"><span>Защитим проезд</span><strong>матами</strong></div>
            <div className="aside-note">Предварительный расчёт — ориентир, не публичная оферта. Точная смета зависит от условий участка и конструкции скважины.</div>
          </aside>
        </section>

        <section className="section calculator-section" id="estimate">
          <div className="section-head">
            <div><div className="eyebrow">01 / Расчёт на месте</div><h2>Соберите свой<br />предварительный расчёт</h2></div>
            <p>Выберите ближайший ориентир. Стартовая глубина подставится автоматически — её можно скорректировать.</p>
          </div>
          <div className="calculator-layout">
            <div className="calc-controls">
              <div className="control-block">
                <div className="control-label">Ваш район <small>Выберите ориентир</small></div>
                <div className="district-grid">
                  {districts.map((item) => (
                    <button key={item.id} className={`district-option ${district === item.id ? 'active' : ''}`} onClick={() => { setDistrict(item.id); setDepth(item.depth); }} data-testid={`button-district-${item.id}`}>
                      {item.label}<span>старт · {item.depth} м</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="control-block">
                <div className="control-label">Глубина <small>Фактическая глубина уточняется по месту</small></div>
                <div className="range-row">
                  <input aria-label="Глубина скважины в метрах" type="range" min="15" max="80" value={depth} onChange={(event) => setDepth(Number(event.target.value))} data-testid="input-depth" />
                  <div className="depth-value mono">{depth} м</div>
                </div>
                <div className="range-ends"><span>15 м</span><span>80 м</span></div>
              </div>
              <div className="control-block">
                <div className="control-label">Обсадная труба <small>Цена за метр</small></div>
                <div className="pipe-grid">
                  {pipes.map((item) => (
                    <button key={item.id} className={`pipe-card ${pipe === item.id ? 'active' : ''}`} onClick={() => setPipe(item.id)} data-testid={`button-pipe-${item.id}`}>
                      <strong>{item.label}</strong><span>{item.description}</span><span>{formatRubles(item.rate)} / м</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="control-block" style={{ marginBottom: 0 }}>
                <div className="control-label">Что включить <small>Можно отметить несколько</small></div>
                <div className="check-options">
                  {extras.map((item) => (
                    <label key={item.id} className="check-option">
                      <input type="checkbox" checked={selectedExtras.includes(item.id)} onChange={() => toggleExtra(item.id)} data-testid={`checkbox-option-${item.id}`} />
                      <span><strong>{item.label}</strong><small>+ {formatRubles(item.price)}</small></span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
            <aside className="estimate-panel" aria-live="polite">
              <div>
                <div className="estimate-topline">Ориентир по выбранной комплектации</div>
                <div className="estimate-number mono">{formatRubles(calculation.total).replace(' ₽', '')}<span> ₽</span></div>
                <div className="estimate-caption">Не является окончательной сметой</div>
                <div className="estimate-breakdown">
                  <div className="breakdown-line"><span>{depth} м × {formatRubles(calculation.pipeData.rate)}/м</span><strong>{formatRubles(calculation.pipeCost)}</strong></div>
                  {calculation.extrasData.map((item) => <div className="breakdown-line" key={item.id}><span>{item.label}</span><strong>{formatRubles(item.price)}</strong></div>)}
                  {calculation.extrasData.length === 0 && <div className="breakdown-line"><span>Дополнительные опции</span><strong>не выбраны</strong></div>}
                </div>
              </div>
              <div>
                <div className="estimate-foot">Расчёт помогает понять порядок бюджета. Геология, конструкция и доступ техники могут изменить итоговую стоимость.</div>
                <button className="button-primary" onClick={() => scrollTo('lead-form')} data-testid="button-request-estimate">Обсудить мой расчёт <ArrowRight size={15} /></button>
              </div>
            </aside>
          </div>
        </section>

        <section className="section rig-section" id="equipment">
          <div className="section-head">
            <div><div className="eyebrow">02 / Подбираем технику</div><h2>Буровая — под участок,<br />а не наоборот</h2></div>
            <p>Заранее уточняем ширину ворот, покрытие, деревья и место для работы. Выбор установки зависит от доступа и глубины.</p>
          </div>
          <div className="rig-grid">
            <article className="rig-main">
              <div><div className="rig-tag">МОБИЛЬНАЯ УСТАНОВКА · ОСНОВНОЙ ВЫЕЗД</div><h3>Когда есть место<br />для заезда</h3><p>Рабочая установка для частных участков: обсудим въезд и заранее подскажем, что освободить на площадке.</p></div>
              <div className="rig-specs"><div><strong>до 80 м</strong><small>ориентир по глубине</small></div><div><strong>Подготовка</strong><small>защитные маты под проезд</small></div><div><strong>По месту</strong><small>подбор конструкции</small></div></div>
            </article>
            <aside className="rig-side">
              <article className="rig-secondary"><div className="rig-tag">КОМПАКТНЫЙ ФОРМАТ</div><h3>Узкий проезд</h3><p>Если ворота или проход ограничены, сначала проверим размеры и возможность подать компактную установку.</p><span className="rig-use">Подбирается после оценки участка</span></article>
              <article className="rig-secondary"><div className="rig-tag">СЛОЖНЫЙ ДОСТУП</div><h3>Сначала осмотр</h3><p>При мягком газоне, узком повороте или готовом покрытии согласуем маршрут и защиту до приезда техники.</p><span className="rig-use">Без обещаний «пройдём везде»</span></article>
            </aside>
          </div>
        </section>

        <section className="section process-section" id="process">
          <div className="section-head">
            <div><div className="eyebrow">03 / Понятный порядок работ</div><h2>От первого разговора<br />до паспорта скважины</h2></div>
            <p>Не начинаем с техники у ворот. Сначала согласуем условия участка и состав работ.</p>
          </div>
          <div className="process-grid">
            <article className="process-step"><div className="step-index">01 — СВЯЗЬ</div><div className="step-icon"><MapPin size={21} /></div><h3>Сверяем участок</h3><p>Уточняем адресный ориентир, подъезд, ворота и что уже есть во дворе.</p></article>
            <article className="process-step"><div className="step-index">02 — ПЛАН</div><div className="step-icon"><Gauge size={21} /></div><h3>Обсуждаем грунт</h3><p>Сверяем район и ожидаемую глубину. Конструкцию и бюджет уточняем до старта.</p></article>
            <article className="process-step"><div className="step-index">03 — БУРЕНИЕ</div><div className="step-icon"><Waves size={21} /></div><h3>Работаем аккуратно</h3><p>Готовим площадку, защищаем проезд и выполняем согласованные работы.</p></article>
            <article className="process-step"><div className="step-index">04 — ПЕРЕДАЧА</div><div className="step-icon"><FileCheck2 size={21} /></div><h3>Фиксируем результат</h3><p>Передаём паспорт с основными параметрами и рекомендациями по скважине.</p></article>
          </div>
          <div className="passport">
            <div><h3>Паспорт — чтобы знать,<br />что находится под землёй</h3><p>Фиксируем параметры готовой скважины для эксплуатации и будущего обслуживания.</p></div>
            <ul><li>Глубина и конструкция</li><li>Материалы обсадки</li><li>Основные параметры работ</li><li>Рекомендации по эксплуатации</li></ul>
          </div>
        </section>

        <section className="section areas-section" id="areas">
          <div className="areas-layout">
            <div className="areas-copy">
              <div className="eyebrow">04 / Рядом с Омском</div><h2>Знаем местные<br />ориентиры</h2>
              <p>Стартовые глубины — это отправная точка для разговора, не гарантия результата на конкретном адресе. Состав грунта и вода отличаются даже на соседних участках.</p>
              <div className="areas-list">{districts.map((item) => <div className="area-chip" key={item.id}>{item.label}<span>стартовый ориентир · {item.depth} м</span></div>)}</div>
            </div>
            <div className="map-graphic" aria-label="Схематичная карта зон работы вокруг Омска">
              <div className="map-label one">Пушкино</div><div className="map-label two">Чернолучье</div><div className="map-label three">Ростовка</div><div className="map-label four">Усть-Заостровка</div><div className="map-center">ОМСК</div>
            </div>
          </div>
        </section>

        <section className="section lead-section" id="lead-form">
          <div className="section-head">
            <div><div className="eyebrow">05 / Следующий шаг</div><h2>Поговорим о вашем участке?</h2></div>
            <p>Оставьте контакты и ориентир — обсудим доступ, ожидаемую глубину и состав работ.</p>
          </div>
          <div className="lead-layout">
            <div className="lead-copy">
              <div className="eyebrow">АКВАБУР 55 · ОМСК</div><h2>Смета начинается<br />с вопросов</h2>
              <p>Пока не обещаем точную цену по одному району. Разберём исходные данные и честно отметим, что ещё нужно проверить.</p>
              <div className="lead-reassurance">
                <div><b>01</b> Ваш ориентир и глубина уйдут в заявку</div><div><b>02</b> Можно выбрать удобный канал связи</div><div><b>03</b> Финальную конструкцию обсуждаем до старта</div>
              </div>
            </div>
            {submission ? (
              <div className="success-state" data-testid="status-submission-success">
                <div className="success-mark"><Check size={24} /></div>
                <h3>{submission.delivery === 'email' ? 'Заявка отправлена' : 'Заявка принята'}</h3>
                {submission.delivery === 'email' ? (
                  <p>{submission.message || 'Заявка передана оператору по электронной почте. Мы свяжемся с вами выбранным способом.'}</p>
                ) : (
                  <>
                    <p>Заявка принята в демонстрационном режиме. Email-доставка сейчас не настроена; чтобы продолжить разговор, скопируйте подготовленное сообщение и откройте MAX.</p>
                    <div className="fallback-box"><p>{submission.message || 'Скопируйте текст заявки и отправьте его через MAX.'}</p>
                      <div className="success-actions">
                        <button className="button-primary" onClick={() => copyAndOpenMax()} data-testid="button-copy-open-max"><Clipboard size={14} />{copied ? 'Скопировано · открыть MAX' : 'Скопировать и открыть MAX'}</button>
                        <button className="button-secondary" onClick={() => copyAndOpenMax(submission.maxMessage, 'https://max.ru/')} data-testid="button-open-max">Открыть MAX <ArrowRight size={13} /></button>
                      </div>
                    </div>
                  </>
                )}
                <button className="button-secondary" onClick={() => { setSubmission(null); setCopied(false); }} data-testid="button-another-request">Отправить ещё одну заявку</button>
              </div>
            ) : (
              <form className="lead-form" onSubmit={submitLead} noValidate>
                <div className="form-grid">
                  <div className="field"><label htmlFor="lead-name">Как к вам обращаться</label><input id="lead-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Имя" autoComplete="name" data-testid="input-name" /></div>
                  <div className="field"><label htmlFor="lead-phone">Телефон</label><input id="lead-phone" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+7 ___ ___-__-__" inputMode="tel" autoComplete="tel" data-testid="input-phone" /></div>
                  <div className="field full"><label htmlFor="lead-district">Район / ориентир участка</label><select id="lead-district" value={district} onChange={(event) => { const next = districts.find((item) => item.id === event.target.value); if (next) { setDistrict(next.id); setDepth(next.depth); } }} data-testid="select-lead-district">{districts.map((item) => <option value={item.id} key={item.id}>{item.label} · ориентир {item.depth} м</option>)}</select></div>
                  <div className="field full"><span className="form-label">Как удобнее связаться</span><div className="contact-options">
                    <button type="button" className={`contact-choice ${contactMethod === 'max' ? 'active' : ''}`} onClick={() => setContactMethod('max')} data-testid="button-contact-max">MAX</button>
                    <button type="button" className={`contact-choice ${contactMethod === 'email' ? 'active' : ''}`} onClick={() => setContactMethod('email')} data-testid="button-contact-email">Электронная почта</button>
                  </div></div>
                  {contactMethod === 'email' && <div className="field full"><label htmlFor="lead-email">Электронная почта</label><input id="lead-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.ru" autoComplete="email" data-testid="input-email" /></div>}
                  <label className="privacy-line"><input type="checkbox" checked={privacyAccepted} onChange={(event) => setPrivacyAccepted(event.target.checked)} data-testid="checkbox-privacy" /><span>Я ознакомился(ась) с <button type="button" className="text-button" onClick={(event) => { event.preventDefault(); setPrivacyOpen(true); }}>проектом политики обработки персональных данных</button> и даю согласие на обработку данных для ответа на заявку.</span></label>
                  <input type="text" name="website_url" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: 1, height: 1 }} />
                  {error && <div className="form-error" role="alert" data-testid="status-form-error">{error}</div>}
                  {createLead.isError && !error && <div className="form-error" role="alert">Сервис временно недоступен. Попробуйте ещё раз.</div>}
                  <div className="submit-row"><button className="button-primary" type="submit" disabled={createLead.isPending} data-testid="button-submit-lead">{createLead.isPending ? 'Отправляем…' : 'Отправить заявку'} <ArrowRight size={14} /></button><span className="form-note">Расчёт не является офертой.<br />Ответим по выбранному каналу связи.</span></div>
                </div>
              </form>
            )}
          </div>
        </section>
      </main>

      <footer className="footer">
        <a className="brand" href="#top"><span className="brand-mark">АБ</span><span style={{ color: 'white' }}>АКВАБУР <small>ОМСКАЯ ОБЛАСТЬ · 55</small></span></a>
        <small>Предварительные цены и глубины уточняются после обсуждения участка.<br />© АкваБур 55 · Информация на странице не является публичной офертой.</small>
        <button onClick={() => setPrivacyOpen(true)} data-testid="button-footer-privacy">Проект политики данных</button>
      </footer>

      <div className="mobile-actions" aria-label="Быстрые действия">
        <button className="mobile-secondary" onClick={() => scrollTo('lead-form')} data-testid="button-mobile-call">Связаться</button>
        <button className="mobile-primary" onClick={() => copyAndOpenMax(preparedMessage, 'https://max.ru/')} data-testid="button-mobile-max">{copied ? 'Текст скопирован · MAX' : 'Скопировать и открыть MAX'}</button>
        <button className="mobile-secondary" onClick={() => scrollTo('estimate')} data-testid="button-mobile-estimate">Расчёт</button>
      </div>

      {privacyOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setPrivacyOpen(false); }}>
          <section className="privacy-modal" role="dialog" aria-modal="true" aria-labelledby="privacy-title">
            <button className="modal-close" aria-label="Закрыть" onClick={() => setPrivacyOpen(false)} data-testid="button-close-privacy"><X size={20} /></button>
            <div className="eyebrow">Документ требует заполнения</div><h2 id="privacy-title">Политика обработки данных</h2>
            <p className="draft-alert"><strong>Проект / черновик.</strong> Этот текст не является утверждённой политикой и не подтверждает соответствие требованиям законодательства. До публикации оператор должен проверить и утвердить сведения.</p>
            <p>Форма запрашивает имя, телефон, выбранный район, глубину, комплектацию и удобный способ связи. Адрес электронной почты запрашивается, только если выбран контакт по email. Данные предназначены для обработки обращения и подготовки ответа по заявке.</p>
            <p><strong>Не заполнено:</strong> полное наименование и контакты оператора, правовое основание обработки, сроки хранения, порядок отзыва согласия, сведения о защите данных и адрес для обращений. Пока эти условия не подтверждены, окончательный текст политики и срок хранения не заявляются.</p>
            <button className="button-primary" onClick={() => setPrivacyOpen(false)} data-testid="button-acknowledge-privacy">Понятно</button>
          </section>
        </div>
      )}
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Landing />
    </QueryClientProvider>
  );
}

export default App;
