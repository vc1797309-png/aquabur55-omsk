import { Router, type IRouter } from "express";
import nodemailer from "nodemailer";
import { CreateLeadBody, CreateLeadResponse } from "@workspace/api-zod";

const router: IRouter = Router();

const vehicleLabels: Record<string, string> = {
  sedan: "Легковой автомобиль",
  crossover: "Кроссовер",
  suv: "Внедорожник",
  minibus: "Микроавтобус",
  special: "Спецтехника",
};

const extraLabels: Record<string, string> = {
  warmup: "Отогрев автомобиля пушкой",
  fuel: "Подвоз топлива",
};

const basePrices: Record<string, number> = {
  sedan: 2000,
  crossover: 2500,
  suv: 3000,
  minibus: 3000,
  special: 0,
};

const extraPrices: Record<string, number> = {
  warmup: 1500,
  fuel: 1000,
};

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
  const port = portValue ? Number(portValue) : 587;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.EMAIL_FROM;
  const to = process.env.EMAIL_TO;

  if (
    !host ||
    !Number.isInteger(port) ||
    port <= 0 ||
    !from ||
    !to ||
    Boolean(user) !== Boolean(pass)
  ) {
    return null;
  }

  return {
    host,
    port,
    secure: process.env.SMTP_SECURE === "true" || port === 465,
    auth: user && pass ? { user, pass } : undefined,
    from,
    to,
  };
}

router.post("/lead", async (req, res): Promise<void> => {
  const parsed = CreateLeadBody.safeParse(req.body);
  if (!parsed.success) {
    req.log.warn(
      { fields: parsed.error.issues.map((issue) => issue.path.join(".")) },
      "Rejected invalid lead submission",
    );
    res.status(400).json({ error: "Проверьте заполнение заявки." });
    return;
  }

  const lead = parsed.data;
  const expectedPrice =
    lead.vehicleType === "special"
      ? 0
      : (basePrices[lead.vehicleType] ?? 0) +
        (lead.locationType === "highway"
          ? Math.ceil(lead.distanceKm * 70)
          : 0) +
        (lead.lockedWheels ? 500 : 0) +
        lead.extras.reduce(
          (total, extra) => total + (extraPrices[extra] ?? 0),
          0,
        );

  if (
    (lead.locationType === "district" && lead.distanceKm !== 0) ||
    lead.estimatedPrice !== expectedPrice
  ) {
    res.status(400).json({
      error: "Пересчитайте стоимость и отправьте заявку ещё раз.",
    });
    return;
  }

  const mailConfig = getMailConfig();

  if (!mailConfig) {
    req.log.warn(
      {
        lead: {
          ...lead,
          phone: lead.phone,
          latitude: lead.latitude,
          longitude: lead.longitude,
        },
      },
      "Demo lead captured in server logs; SMTP is not configured",
    );
    res.status(201).json(
      CreateLeadResponse.parse({
        accepted: true,
        delivery: "demo_log",
        message:
          "Демо-заявка записана в журнал сервера. Отправка на почту ещё не настроена.",
      }),
    );
    return;
  }

  const vehicleLabel = vehicleLabels[lead.vehicleType] ?? "Автомобиль";
  const extras = lead.extras.length
    ? lead.extras.map((extra) => extraLabels[extra] ?? extra).join(", ")
    : "нет";
  const locationLabel =
    lead.locationType === "highway"
      ? `Трасса / за городом: ${lead.area}, ${lead.distanceKm} км`
      : `Омск: ${lead.area}`;
  const priceLabel =
    lead.vehicleType === "special"
      ? "Стоимость уточнит диспетчер"
      : `${lead.estimatedPrice.toLocaleString("ru-RU")} ₽ (предварительно)`;
  const mapText = lead.mapUrl
    ? `<p><strong>Карта:</strong> ${escapeHtml(lead.mapUrl)}</p>`
    : "";
  const coordinatesText =
    lead.latitude != null && lead.longitude != null
      ? `<p><strong>Координаты:</strong> ${lead.latitude}, ${lead.longitude}</p>`
      : "";
  const nameText = lead.name ? escapeHtml(lead.name) : "не указано";
  const messageText = lead.message ? escapeHtml(lead.message) : "нет";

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
      subject: `Новая заявка «АвтоСпас 55» — ${vehicleLabel}`,
      text: [
        `Имя: ${lead.name || "не указано"}`,
        `Телефон: ${lead.phone}`,
        `Автомобиль: ${vehicleLabel}`,
        `Место: ${locationLabel}`,
        `Предварительная цена: ${priceLabel}`,
        `Колёса заблокированы: ${lead.lockedWheels ? "да" : "нет"}`,
        `Дополнительные услуги: ${extras}`,
        `Комментарий: ${lead.message || "нет"}`,
        lead.mapUrl ? `Карта: ${lead.mapUrl}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
      html: `
        <div style="font-family:Arial,sans-serif;color:#18181b;max-width:600px">
          <h1 style="font-size:22px">Новая заявка «АвтоСпас 55»</h1>
          <table style="border-collapse:collapse;width:100%">
            <tr><td style="padding:8px;border-bottom:1px solid #ddd">Имя</td><td style="padding:8px;border-bottom:1px solid #ddd">${nameText}</td></tr>
            <tr><td style="padding:8px;border-bottom:1px solid #ddd">Телефон</td><td style="padding:8px;border-bottom:1px solid #ddd">${escapeHtml(lead.phone)}</td></tr>
            <tr><td style="padding:8px;border-bottom:1px solid #ddd">Автомобиль</td><td style="padding:8px;border-bottom:1px solid #ddd">${escapeHtml(vehicleLabel)}</td></tr>
            <tr><td style="padding:8px;border-bottom:1px solid #ddd">Место</td><td style="padding:8px;border-bottom:1px solid #ddd">${escapeHtml(locationLabel)}</td></tr>
            <tr><td style="padding:8px;border-bottom:1px solid #ddd">Цена</td><td style="padding:8px;border-bottom:1px solid #ddd">${escapeHtml(priceLabel)}</td></tr>
            <tr><td style="padding:8px;border-bottom:1px solid #ddd">Колёса заблокированы</td><td style="padding:8px;border-bottom:1px solid #ddd">${lead.lockedWheels ? "Да" : "Нет"}</td></tr>
            <tr><td style="padding:8px;border-bottom:1px solid #ddd">Доп. услуги</td><td style="padding:8px;border-bottom:1px solid #ddd">${escapeHtml(extras)}</td></tr>
            <tr><td style="padding:8px;border-bottom:1px solid #ddd">Комментарий</td><td style="padding:8px;border-bottom:1px solid #ddd">${messageText}</td></tr>
          </table>
          ${coordinatesText}
          ${mapText}
        </div>
      `,
    });
  } catch (error) {
    req.log.error({ err: error }, "Could not deliver lead email");
    res.status(503).json({
      error: "Не удалось отправить заявку. Позвоните диспетчеру или повторите позже.",
    });
    return;
  }

  res.status(201).json(
    CreateLeadResponse.parse({
      accepted: true,
      delivery: "email",
      message:
        "Заявка отправлена диспетчеру. Стоимость и время подачи подтвердят по телефону.",
    }),
  );
});

export default router;
