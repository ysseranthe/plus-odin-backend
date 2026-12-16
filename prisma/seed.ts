import {
  ComplaintStatus,
  GatheringCategory,
  GatheringStatus,
  MembershipStatus,
  PrismaClient,
  UserRole,
} from '@prisma/client';

const prisma = new PrismaClient();

const IDS = {
  users: {
    admin: '11111111-1111-4111-8111-111111111101',
    pavel: '11111111-1111-4111-8111-111111111102',
    artem: '11111111-1111-4111-8111-111111111103',
    daria: '11111111-1111-4111-8111-111111111104',
    max: '11111111-1111-4111-8111-111111111105',
    elena: '11111111-1111-4111-8111-111111111106',
    nikita: '11111111-1111-4111-8111-111111111107',
    sofia: '11111111-1111-4111-8111-111111111108',
  },
  gatherings: {
    sportFootball: '22222222-2222-4222-8222-222222222201',
    sportFootballCompleted: '22222222-2222-4222-8222-222222222202',
    sportBasketball: '22222222-2222-4222-8222-222222222203',
    sportTennis: '22222222-2222-4222-8222-222222222204',
    sportVolleyball: '22222222-2222-4222-8222-222222222205',
    esportsDota2: '22222222-2222-4222-8222-222222222206',
    esportsCs2: '22222222-2222-4222-8222-222222222207',
    esportsValorant: '22222222-2222-4222-8222-222222222208',
    esportsApex: '22222222-2222-4222-8222-222222222209',
  },
  notifications: {
    n1: '33333333-3333-4333-8333-333333333301',
    n2: '33333333-3333-4333-8333-333333333302',
    n3: '33333333-3333-4333-8333-333333333303',
    n4: '33333333-3333-4333-8333-333333333304',
    n5: '33333333-3333-4333-8333-333333333305',
    n6: '33333333-3333-4333-8333-333333333306',
  },
  audit: {
    a1: '44444444-4444-4444-8444-444444444401',
    a2: '44444444-4444-4444-8444-444444444402',
    a3: '44444444-4444-4444-8444-444444444403',
    a4: '44444444-4444-4444-8444-444444444404',
    a5: '44444444-4444-4444-8444-444444444405',
  },
};

function hoursFromNow(h: number): Date {
  return new Date(Date.now() + h * 60 * 60 * 1000);
}

async function main() {
  const usersData = [
    {
      id: IDS.users.admin,
      displayName: 'Admin Moderator',
      email: 'seed.admin@plusodin.ru',
      city: 'Москва',
      reliabilityIndex: 100.0,
      role: UserRole.admin,
    },
    {
      id: IDS.users.pavel,
      displayName: 'Павел Андреев',
      email: 'seed.pavel@plusodin.ru',
      city: 'Калуга',
      reliabilityIndex: 98.5,
      role: UserRole.host,
    },
    {
      id: IDS.users.artem,
      displayName: 'Артём Волков',
      email: 'seed.alex@plusodin.ru',
      city: 'Калуга',
      reliabilityIndex: 100.0,
      role: UserRole.host,
    },
    {
      id: IDS.users.daria,
      displayName: 'Дарья Волкова',
      email: 'seed.daria@plusodin.ru',
      city: 'Москва',
      reliabilityIndex: 97.5,
      role: UserRole.host,
    },
    {
      id: IDS.users.max,
      displayName: 'Ivan Player',
      email: 'seed.ivan@plusodin.ru',
      city: 'Москва',
      reliabilityIndex: 80.0,
      role: UserRole.player,
    },
    {
      id: IDS.users.elena,
      displayName: 'Елена Морозова',
      email: 'seed.elena@plusodin.ru',
      city: 'Калуга',
      reliabilityIndex: 96.0,
      role: UserRole.player,
    },
    {
      id: IDS.users.nikita,
      displayName: 'Никита Орлов',
      email: 'seed.nikita@plusodin.ru',
      city: 'Москва',
      reliabilityIndex: 92.0,
      role: UserRole.player,
    },
    {
      id: IDS.users.sofia,
      displayName: 'София Лебедева',
      email: 'seed.sofia@plusodin.ru',
      city: 'Калуга',
      reliabilityIndex: 99.0,
      role: UserRole.player,
    },
  ];

  for (const u of usersData) {
    await prisma.user.upsert({
      where: { id: u.id },
      update: {
        displayName: u.displayName,
        email: u.email,
        city: u.city,
        reliabilityIndex: u.reliabilityIndex,
        role: u.role,
      },
      create: {
        ...u,
        passwordHash: '$2b$10$seededhashforlocaldevelopmentonly123456',
      },
    });
  }

  const extAccounts = [
    { userId: IDS.users.pavel, provider: 'telegram', providerUserId: 'tg_pavel_kaluga' },
    { userId: IDS.users.artem, provider: 'discord', providerUserId: 'dc_alex_host' },
    { userId: IDS.users.daria, provider: 'vk', providerUserId: 'vk_daria_msk' },
    { userId: IDS.users.max, provider: 'discord', providerUserId: 'dc_ivan_player' },
    { userId: IDS.users.nikita, provider: 'telegram', providerUserId: 'tg_nikita_esports' },
  ];

  for (const acc of extAccounts) {
    await prisma.externalAccount.upsert({
      where: {
        provider_providerUserId: {
          provider: acc.provider,
          providerUserId: acc.providerUserId,
        },
      },
      update: { userId: acc.userId },
      create: acc,
    });
  }

  const gatheringsData = [
    {
      id: IDS.gatherings.sportFootball,
      hostId: IDS.users.pavel,
      category: GatheringCategory.sport,
      discipline: 'Футбол',
      title: 'Вечерний футбол 6x6 на искусственном поле',
      description: 'Два тайма по 30 минут, манишки и мячи берём с собой. Ищем игроков в защиту и центр.',
      startsAt: hoursFromNow(18),
      locationText: 'Калуга, улица Комсомольская Роща, 39 с39',
      latitude: 54.5293,
      longitude: 36.2754,
      voiceChatUrl: null,
      capacity: 12,
      status: GatheringStatus.open,
      requiredRank: 'Любитель',
    },
    {
      id: IDS.gatherings.sportFootballCompleted,
      hostId: IDS.users.artem,
      category: GatheringCategory.sport,
      discipline: 'Футбол',
      title: 'Мини-футбол 5x5 на манеже',
      description: 'Прошедшая игра — можно поставить оценку участникам и посмотреть историю.',
      startsAt: hoursFromNow(-48),
      locationText: 'Калуга, улица Кирова, 20',
      latitude: 54.5162,
      longitude: 36.2651,
      voiceChatUrl: null,
      capacity: 10,
      status: GatheringStatus.completed,
      requiredRank: 'Уверенный (ЛФЛ)',
    },
    {
      id: IDS.gatherings.sportBasketball,
      hostId: IDS.users.daria,
      category: GatheringCategory.sport,
      discipline: 'Баскетбол',
      title: 'Стритбол и игры 3x3 / 5x5 в зале',
      description: 'Разминка бросками, затем серии игр до 15 очков. Нужны разыгрывающие и большие.',
      startsAt: hoursFromNow(26),
      locationText: 'Москва, Овчинниковская набережная, 14',
      latitude: 55.74431,
      longitude: 37.63106,
      voiceChatUrl: null,
      capacity: 10,
      status: GatheringStatus.open,
      requiredRank: 'Любитель (стритбол)',
    },
    {
      id: IDS.gatherings.sportTennis,
      hostId: IDS.users.sofia,
      category: GatheringCategory.sport,
      discipline: 'Теннис',
      title: 'Парный теннис и розыгрыши на кортах',
      description: 'Формируем пары по уровню, играем сеты и отрабатываем подачу на задней линии.',
      startsAt: hoursFromNow(36),
      locationText: 'Москва, Лужнецкая набережная, 24',
      latitude: 55.7158,
      longitude: 37.5537,
      voiceChatUrl: null,
      capacity: 4,
      status: GatheringStatus.full,
      requiredRank: 'NTRP 3.0–3.5',
    },
    {
      id: IDS.gatherings.sportVolleyball,
      hostId: IDS.users.daria,
      category: GatheringCategory.sport,
      discipline: 'Волейбол',
      title: 'Микс-волейбол в зале 6x6',
      description: 'Динамичные партии, ротация позиций, сменная обувь обязательна.',
      startsAt: hoursFromNow(44),
      locationText: 'Калуга, Театральная улица, 9',
      latitude: 54.5071,
      longitude: 36.2522,
      voiceChatUrl: null,
      capacity: 12,
      status: GatheringStatus.open,
      requiredRank: 'Любитель (лайт)',
    },
    {
      id: IDS.gatherings.esportsDota2,
      hostId: IDS.users.nikita,
      category: GatheringCategory.esports,
      discipline: 'Dota 2',
      title: 'Пати-рейтинг 5 на 5 после работы',
      description: 'Играем 2–3 рейтинговые карты, заранее делим роли (1–5), без тильта.',
      startsAt: hoursFromNow(10),
      locationText: 'Онлайн / Discord',
      latitude: null,
      longitude: null,
      voiceChatUrl: 'https://discord.gg/plus-odin-dota2',
      capacity: 5,
      status: GatheringStatus.open,
      requiredRank: 'Легенда / Властелин',
    },
    {
      id: IDS.gatherings.esportsCs2,
      hostId: IDS.users.max,
      category: GatheringCategory.esports,
      discipline: 'CS2',
      title: 'Стак на Faceit / Premier вечером',
      description: 'Ищем игроков с микрофоном, делаем коллы, смотрим раскидки и играем на результат.',
      startsAt: hoursFromNow(5),
      locationText: 'Онлайн / Discord',
      latitude: null,
      longitude: null,
      voiceChatUrl: 'https://discord.gg/plus-odin-cs2',
      capacity: 5,
      status: GatheringStatus.open,
      requiredRank: 'Premier 15–20k',
    },
    {
      id: IDS.gatherings.esportsValorant,
      hostId: IDS.users.elena,
      category: GatheringCategory.esports,
      discipline: 'Valorant',
      title: 'Рейтинговый стак 5x5 с акцентом на комм',
      description: 'Нужны дуэлянт и смокер/инициатор, играем связки и ретейки.',
      startsAt: hoursFromNow(15),
      locationText: 'Онлайн / Discord',
      latitude: null,
      longitude: null,
      voiceChatUrl: 'https://discord.gg/plus-odin-valorant',
      capacity: 5,
      status: GatheringStatus.open,
      requiredRank: 'Золото – Платина',
    },
    {
      id: IDS.gatherings.esportsApex,
      hostId: IDS.users.nikita,
      category: GatheringCategory.esports,
      discipline: 'Apex Legends',
      title: 'Трио в рейтинге: ротации и файты по инфе',
      description: 'Берём плотную связку легенд, играем на позиционку и финальные кольца.',
      startsAt: hoursFromNow(22),
      locationText: 'Онлайн / Discord',
      latitude: null,
      longitude: null,
      voiceChatUrl: 'https://discord.gg/plus-odin-apex',
      capacity: 3,
      status: GatheringStatus.full,
      requiredRank: 'Платина',
    },
  ];

  for (const g of gatheringsData) {
    await prisma.gathering.upsert({
      where: { id: g.id },
      update: {
        hostId: g.hostId,
        category: g.category,
        discipline: g.discipline,
        title: g.title,
        description: g.description,
        startsAt: g.startsAt,
        locationText: g.locationText,
        latitude: g.latitude,
        longitude: g.longitude,
        voiceChatUrl: g.voiceChatUrl,
        capacity: g.capacity,
        status: g.status,
        requiredRank: g.requiredRank,
      },
      create: g,
    });
  }

  const membershipsData = [
    { gatheringId: IDS.gatherings.sportFootball, userId: IDS.users.artem, status: MembershipStatus.joined },
    { gatheringId: IDS.gatherings.sportFootball, userId: IDS.users.elena, status: MembershipStatus.joined },
    { gatheringId: IDS.gatherings.sportFootball, userId: IDS.users.sofia, status: MembershipStatus.joined },
    { gatheringId: IDS.gatherings.sportFootballCompleted, userId: IDS.users.pavel, status: MembershipStatus.joined },
    { gatheringId: IDS.gatherings.sportFootballCompleted, userId: IDS.users.max, status: MembershipStatus.joined },
    { gatheringId: IDS.gatherings.sportFootballCompleted, userId: IDS.users.elena, status: MembershipStatus.joined },
    { gatheringId: IDS.gatherings.sportBasketball, userId: IDS.users.nikita, status: MembershipStatus.joined },
    { gatheringId: IDS.gatherings.sportBasketball, userId: IDS.users.max, status: MembershipStatus.left },
    { gatheringId: IDS.gatherings.sportTennis, userId: IDS.users.daria, status: MembershipStatus.joined },
    { gatheringId: IDS.gatherings.sportTennis, userId: IDS.users.pavel, status: MembershipStatus.joined },
    { gatheringId: IDS.gatherings.sportTennis, userId: IDS.users.elena, status: MembershipStatus.joined },
    { gatheringId: IDS.gatherings.sportVolleyball, userId: IDS.users.sofia, status: MembershipStatus.joined },
    { gatheringId: IDS.gatherings.sportVolleyball, userId: IDS.users.pavel, status: MembershipStatus.joined },
    { gatheringId: IDS.gatherings.esportsDota2, userId: IDS.users.max, status: MembershipStatus.joined },
    { gatheringId: IDS.gatherings.esportsDota2, userId: IDS.users.pavel, status: MembershipStatus.joined },
    { gatheringId: IDS.gatherings.esportsCs2, userId: IDS.users.nikita, status: MembershipStatus.joined },
    { gatheringId: IDS.gatherings.esportsValorant, userId: IDS.users.sofia, status: MembershipStatus.joined },
    { gatheringId: IDS.gatherings.esportsValorant, userId: IDS.users.daria, status: MembershipStatus.joined },
    { gatheringId: IDS.gatherings.esportsApex, userId: IDS.users.max, status: MembershipStatus.joined },
    { gatheringId: IDS.gatherings.esportsApex, userId: IDS.users.elena, status: MembershipStatus.joined },
  ];

  const seededGatheringIds = Object.values(IDS.gatherings);
  const existingSeedMemberships = await prisma.membership.findMany({
    where: { gatheringId: { in: seededGatheringIds } },
    select: { id: true, gatheringId: true, userId: true },
  });

  const allowedPairs = new Set(
    membershipsData.map((m) => `${m.gatheringId}::${m.userId}`),
  );
  const staleMembershipIds = existingSeedMemberships
    .filter((m) => !allowedPairs.has(`${m.gatheringId}::${m.userId}`))
    .map((m) => m.id);

  if (staleMembershipIds.length > 0) {
    await prisma.membership.deleteMany({
      where: { id: { in: staleMembershipIds } },
    });
  }

  for (const m of membershipsData) {
    await prisma.membership.upsert({
      where: {
        gatheringId_userId: {
          gatheringId: m.gatheringId,
          userId: m.userId,
        },
      },
      update: { status: m.status },
      create: m,
    });
  }

  const ratingsData = [
    {
      gatheringId: IDS.gatherings.sportFootballCompleted,
      authorId: IDS.users.pavel,
      targetUserId: IDS.users.artem,
      score: 5,
      comment: 'Чёткая организация, вовремя открыл зал и собрал состав.',
    },
    {
      gatheringId: IDS.gatherings.sportFootballCompleted,
      authorId: IDS.users.artem,
      targetUserId: IDS.users.elena,
      score: 5,
      comment: 'Отличный темп и командная игра весь матч.',
    },
    {
      gatheringId: IDS.gatherings.sportFootballCompleted,
      authorId: IDS.users.artem,
      targetUserId: IDS.users.max,
      score: 3,
      comment: 'Опоздал на 20 минут, но в целом доиграли нормально.',
    },
  ];

  for (const r of ratingsData) {
    await prisma.rating.upsert({
      where: {
        gatheringId_authorId_targetUserId: {
          gatheringId: r.gatheringId,
          authorId: r.authorId,
          targetUserId: r.targetUserId,
        },
      },
      update: { score: r.score, comment: r.comment },
      create: r,
    });
  }

  const complaintsData = [
    {
      gatheringId: IDS.gatherings.sportFootballCompleted,
      authorId: IDS.users.pavel,
      targetUserId: IDS.users.max,
      reason: 'late_cancel',
      comment: 'Задержался на 20 минут без предупреждения.',
      status: ComplaintStatus.resolved,
      moderatorId: IDS.users.admin,
      resolvedAt: hoursFromNow(-24),
    },
    {
      gatheringId: IDS.gatherings.esportsCs2,
      authorId: IDS.users.nikita,
      targetUserId: IDS.users.max,
      reason: 'no_show',
      comment: 'Не пришёл на вечерний стак.',
      status: ComplaintStatus.pending,
      moderatorId: null,
      resolvedAt: null,
    },
  ];

  for (const c of complaintsData) {
    const existing = await prisma.complaint.findFirst({
      where: {
        gatheringId: c.gatheringId,
        authorId: c.authorId,
        targetUserId: c.targetUserId,
      },
    });
    if (!existing) {
      await prisma.complaint.create({ data: c });
    }
  }

  const notificationsData = [
    {
      id: IDS.notifications.n1,
      userId: IDS.users.pavel,
      type: 'gathering_joined',
      payloadJson: {
        gatheringId: IDS.gatherings.sportFootball,
        title: 'Вечерний футбол 6x6 на искусственном поле',
        joinedUserName: 'София Лебедева',
      },
      readAt: null,
    },
    {
      id: IDS.notifications.n2,
      userId: IDS.users.artem,
      type: 'rating_reminder',
      payloadJson: {
        gatheringId: IDS.gatherings.sportFootballCompleted,
        title: 'Мини-футбол 5x5 на манеже',
      },
      readAt: null,
    },
    {
      id: IDS.notifications.n3,
      userId: IDS.users.daria,
      type: 'gathering_created',
      payloadJson: {
        gatheringId: IDS.gatherings.sportBasketball,
        title: 'Стритбол и игры 3x3 / 5x5 в зале',
      },
      readAt: null,
    },
    {
      id: IDS.notifications.n4,
      userId: IDS.users.sofia,
      type: 'gathering_full',
      payloadJson: {
        gatheringId: IDS.gatherings.sportTennis,
        title: 'Парный теннис и розыгрыши на кортах',
      },
      readAt: null,
    },
    {
      id: IDS.notifications.n5,
      userId: IDS.users.nikita,
      type: 'gathering_created',
      payloadJson: {
        gatheringId: IDS.gatherings.esportsDota2,
        title: 'Пати-рейтинг 5 на 5 после работы',
      },
      readAt: null,
    },
    {
      id: IDS.notifications.n6,
      userId: IDS.users.max,
      type: 'complaint_status_updated',
      payloadJson: {
        gatheringId: IDS.gatherings.sportFootballCompleted,
        status: 'resolved',
      },
      readAt: hoursFromNow(-12),
    },
  ];

  for (const n of notificationsData) {
    await prisma.notification.upsert({
      where: { id: n.id },
      update: {
        type: n.type,
        payloadJson: n.payloadJson,
        readAt: n.readAt,
      },
      create: n,
    });
  }

  const auditLogsData = [
    {
      id: IDS.audit.a1,
      actorId: IDS.users.pavel,
      action: 'gathering.created',
      entityType: 'gathering',
      entityId: IDS.gatherings.sportFootball,
      detailsJson: { category: 'sport', discipline: 'Футбол' },
    },
    {
      id: IDS.audit.a2,
      actorId: IDS.users.daria,
      action: 'gathering.created',
      entityType: 'gathering',
      entityId: IDS.gatherings.sportBasketball,
      detailsJson: { category: 'sport', discipline: 'Баскетбол' },
    },
    {
      id: IDS.audit.a3,
      actorId: IDS.users.sofia,
      action: 'gathering.created',
      entityType: 'gathering',
      entityId: IDS.gatherings.sportTennis,
      detailsJson: { category: 'sport', discipline: 'Теннис' },
    },
    {
      id: IDS.audit.a4,
      actorId: IDS.users.nikita,
      action: 'gathering.created',
      entityType: 'gathering',
      entityId: IDS.gatherings.esportsDota2,
      detailsJson: { category: 'esports', discipline: 'Dota 2' },
    },
    {
      id: IDS.audit.a5,
      actorId: IDS.users.max,
      action: 'gathering.created',
      entityType: 'gathering',
      entityId: IDS.gatherings.esportsCs2,
      detailsJson: { category: 'esports', discipline: 'CS2' },
    },
  ];

  for (const a of auditLogsData) {
    await prisma.auditLog.upsert({
      where: { id: a.id },
      update: {
        action: a.action,
        detailsJson: a.detailsJson,
      },
      create: a,
    });
  }

  console.log('Seed completed successfully.');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });