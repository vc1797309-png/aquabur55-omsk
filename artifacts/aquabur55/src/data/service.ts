export const districts = [
  { id: 'pushkino-podgorodka', label: 'Пушкино / Подгородка', depth: 28 },
  { id: 'druzhino-luzino', label: 'Дружино / Лузино', depth: 32 },
  { id: 'nadezhdino-chernoluchye', label: 'Надеждино / Чернолучье', depth: 35 },
  { id: 'rostovka-syropyatsky', label: 'Ростовка / Сыропятский тракт', depth: 24 },
  { id: 'amur-kirovskii', label: 'Амур / Старый Кировск', depth: 22 },
  { id: 'ust-zaostrovka-irtyshsky', label: 'Усть-Заостровка / Иртышский', depth: 30 },
] as const;

export const pipes = [
  { id: 'pvc125', label: 'ПВХ Ø125', description: 'Базовая обсадная колонна', rate: 2400 },
  { id: 'double', label: 'Двойная обсадка', description: 'Для сложных верхних слоёв', rate: 3200 },
] as const;

export const extras = [
  { id: 'pump', label: 'Насос и подключение', price: 28000 },
  { id: 'caisson', label: 'Кессон', price: 38000 },
  { id: 'summer', label: 'Летний водопровод', price: 9500 },
] as const;

export const formatRubles = (amount: number) =>
  new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 }).format(amount) + ' ₽';
