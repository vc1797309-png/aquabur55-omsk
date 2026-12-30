import { Router, type IRouter } from "express";
import nodemailer from "nodemailer";
import {
  CreateAquaburLeadBody,
  CreateAquaburLeadResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

const districtLabels = {
  "pushkino-podgorodka": "Пушкино / Подгородка",
  "druzhino-luzino": "Дружино / Лузино",
  "nadezhdino-chernoluchye": "Надеждино / Чернолучье",
  "rostovka-syropyatsky": "Ростовка / Сыропятский тракт",
  "amur-kirovskii": "Амур / Старый Кировск",
  "ust-zaostrovka-irtyshsky": "Усть-Заостровка / Иртышский",
} as const;

const pipeOptions = {
  pvc125: { label: "нПВХ пищевая 125 мм", pricePerMeter: 2_400 },
  double: { label: "Металл + нПВХ, двойная", pricePerMeter: 3_200 },
} as const;

const installationOptions = {
  pump: { label: "Насос + автоматика", price: 28_000 },
  caisson: { label: "Пластиковый кессон с монтажом", price: 38_000 },
  summer: { label: "Летний вариант с оголовком", price: 9_500 },
} as const;

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character] ?? character;
  });
}

function getMailConfig() {
  const host = process.env.SMTP_HOST;
  const portValue = process.env.SMTP_PORT;
  const port = portValue ? Number(portValue) : 465;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const to = process.env.LEAD_EMAIL_TO;

  if (
    !host ||
    !Number.isInteger(port) ||
    port <= 0 ||
    !user ||
    !pass ||
    !to
  ) {
    return null;
  }

  return {
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
    from: process.env.SMTP_FROM || user,
    to,
  };
}

function getMaxContactUrl(): string | null {
  const candidate = process.env.MAX_CONTACT_URL?.trim();
  if (!candidate) return null;

  try {
    const url = new URL(candidate);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

router.post("/send-lead", async (req, res): Promise<void> => {
  const parsed = CreateAquaburLeadBody.safeParse(req.body);
  if (!parsed.success) {
    req.log.warn(
      { fields: parsed.error.issues.map((issue) => issue.path.join(".")) },
      "Rejected invalid AquaBur55 lead",
    );
    res.status(400).json({ error: "Проверьте заполнение заявки." });
    return;
  }

  const lead = parsed.data;
  if (!lead.privacyAccepted) {
    res.status(400).json({ error: "Нужно согласиться на обработку данных." });
    return;
  }

  if (lead.contactMethod === "email" && !lead.email) {
    res.status(400).json({
      error: "Укажите email, чтобы получить ответ по электронной почте.",
    });
    return;
  }

  if (new Set(lead.options).size !== lead.options.length) {
    res.status(400).json({ error: "Уберите повторяющиеся опции." });
    return;
  }

  const expectedPrice =
    lead.depth * pipeOptions[lead.pipe].pricePerMeter +
    lead.options.reduce(
      (total, option) => total + installationOptions[option].price,
      0,
    );

  if (lead.estimatedPrice !== expectedPrice) {
    res.status(400).json({
      error: "Смета изменилась. Пересчитайте стоимость и повторите отправку.",
    });
    return;
  }

  const district = districtLabels[lead.district];
  const selectedOptions = lead.options.length
    ? lead.options.map((option) => installationOptions[option].label).join(", ")
    : "Без дополнительного обустройства";
  const estimate = `${lead.estimatedPrice.toLocaleString("ru-RU")} ₽`;
  const maxMessage = [
    "Здравствуйте! Хочу уточнить расчёт скважины.",
    `Имя: ${lead.name}`,
    `Телефон: ${lead.phone}`,
    `Район: ${district}`,
    `Глубина: ${lead.depth} м`,
    `Труба: ${pipeOptions[lead.pipe].label} — ${pipeOptions[lead.pipe].pricePerMeter.toLocaleString("ru-RU")} ₽/м`,
    `Обустройство: ${selectedOptions}`,
    `Предварительная смета: ${estimate}`,
  ].join("\n");
  const maxContactUrl = getMaxContactUrl();

  if (lead.website_url?.trim()) {
    res.status(201).json(
      CreateAquaburLeadResponse.parse({
        accepted: true,
        delivery: "demo_log",
        message: "Заявка принята.",
        maxMessage: "",
        maxContactUrl: null,
      }),
    );
    return;
  }

  const mailConfig = getMailConfig();
  if (!mailConfig) {
    req.log.warn(
      {
        lead: {
          name: lead.name,
          phone: lead.phone,
          email: lead.email,
          district,
          depth: lead.depth,
          pipe: pipeOptions[lead.pipe].label,
          options: selectedOptions,
          estimatedPrice: lead.estimatedPrice,
          contactMethod: lead.contactMethod,
        },
      },
      "Demo AquaBur55 lead captured; SMTP is not configured",
    );
    res.status(201).json(
      CreateAquaburLeadResponse.parse({
        accepted: true,
        delivery: "demo_log",
        message:
          "Заявка принята в демо-режиме. Email пока не подключён; сведения доступны в журнале API.",
        maxMessage,
        maxContactUrl,
      }),
    );
    return;
  }

  const text = [
    "Новая заявка «АкваБур 55»",
    `Имя: ${lead.name}`,
    `Телефон: ${lead.phone}`,
    `Email для ответа: ${lead.email || "не указан"}`,
    `Предпочтительный способ связи: ${lead.contactMethod === "max" ? "MAX" : "Email"}`,
    `Район: ${district}`,
    `Ориентировочная глубина: ${lead.depth} м`,
    `Труба: ${pipeOptions[lead.pipe].label} — ${pipeOptions[lead.pipe].pricePerMeter.toLocaleString("ru-RU")} ₽/м`,
    `Обустройство: ${selectedOptions}`,
    `Предварительная смета: ${estimate}`,
  ].join("\n");
  const tableRows = [
    ["Имя", lead.name],
    ["Телефон", lead.phone],
    ["Email для ответа", lead.email || "не указан"],
    ["Способ связи", lead.contactMethod === "max" ? "MAX" : "Email"],
    ["Район", district],
    ["Ориентировочная глубина", `${lead.depth} м`],
    [
      "Труба",
      `${pipeOptions[lead.pipe].label} — ${pipeOptions[lead.pipe].pricePerMeter.toLocaleString("ru-RU")} ₽/м`,
    ],
    ["Обустройство", selectedOptions],
    ["Предварительная смета", estimate],
  ]
    .map(
      ([label, value]) =>
        `<tr><th style="text-align:left;padding:8px;border-bottom:1px solid #dbe4ec">${escapeHtml(label)}</th><td style="padding:8px;border-bottom:1px solid #dbe4ec">${escapeHtml(value)}</td></tr>`,
    )
    .join("");

  try {
    const transporter = nodemailer.createTransport({
      host: mailConfig.host,
      port: mailConfig.port,
      secure: mailConfig.secure,
      auth: mailConfig.auth,
    });

    await transporter.sendMail({
      from: mailConfig.from,
      to: mailConfig.to,
      replyTo: lead.email || undefined,
      subject: `Новая заявка «АкваБур 55» — ${district}`,
      text,
      html: `<div style="font-family:Arial,sans-serif;color:#0f172a;max-width:640px"><h1 style="font-size:22px">Новая заявка «АкваБур 55»</h1><table style="border-collapse:collapse;width:100%">${tableRows}</table><p style="color:#475569">Предварительная стоимость; подтвердите параметры с клиентом.</p></div>`,
    });
  } catch (error) {
    req.log.error({ err: error }, "Could not deliver AquaBur55 lead email");
    res.status(503).json({
      error: "Не удалось отправить заявку. Попробуйте позже или выберите MAX.",
    });
    return;
  }

  res.status(201).json(
    CreateAquaburLeadResponse.parse({
      accepted: true,
      delivery: "email",
      message: "Заявка отправлена заказчику на почту.",
      maxMessage,
      maxContactUrl,
    }),
  );
});

export default router;
