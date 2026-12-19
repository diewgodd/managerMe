import type { LifeStatsState, Mission, SavingsGoal, Transaction } from '../types/app';
import { toISODate } from '../utils/lifeStats';

function offsetDateISO(base: Date, dayDelta: number): string {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + dayDelta);
  return toISODate(d);
}

export function createSeedState(today: Date = new Date()): LifeStatsState {
  const year = today.getFullYear();
  const currentMonth = today.getMonth();

  const missions: Mission[] = [
    {
      id: 'm-overdue-1',
      title: 'ชำระค่าบัตรเครดิตประจำเดือน',
      description: 'ตรวจสอบยอดและโอนชำระก่อนคิดดอกเบี้ย',
      date: offsetDateISO(today, -1),
      time: '18:00',
      durationMinutes: 20,
      category: 'finance',
      priority: 'urgent',
      completed: false,
      reminderEnabled: true,
      createdAt: offsetDateISO(today, -6),
    },
    {
      id: 'm-today-1',
      title: 'สรุปรายงานแผนงานไตรมาส 4',
      description: 'เตรียมสไลด์ตัวเลขสำคัญส่งทีมก่อนประชุม',
      date: offsetDateISO(today, 0),
      time: '14:00',
      durationMinutes: 90,
      category: 'work',
      priority: 'urgent',
      completed: false,
      reminderEnabled: true,
      createdAt: offsetDateISO(today, -3),
    },
    {
      id: 'm-today-2',
      title: 'วิ่งออกกำลังกายสวนสาธารณะ 5 กม.',
      description: 'วอร์มร่างกาย 10 นาที เน้นรักษาอัตราการเต้นหัวใจโซน 2',
      date: offsetDateISO(today, 0),
      time: '17:30',
      durationMinutes: 45,
      category: 'health',
      priority: 'high',
      completed: false,
      reminderEnabled: true,
      createdAt: offsetDateISO(today, -2),
    },
    {
      id: 'm-today-3',
      title: 'ทบทวนรายรับ-รายจ่ายประจำสัปดาห์',
      description: 'เช็กงบอาหารและค่าเดินทางไม่ให้เกินแผน',
      date: offsetDateISO(today, 0),
      time: '20:30',
      durationMinutes: 25,
      category: 'finance',
      priority: 'normal',
      completed: true,
      reminderEnabled: true,
      createdAt: offsetDateISO(today, -4),
    },
    {
      id: 'm-soon-1',
      title: 'พาคุณแม่ไปตรวจสุขภาพประจำปี',
      description: 'นัดหมอเวลา 09:30 น. อย่าลืมนำผลตรวจรอบก่อนไปด้วย',
      date: offsetDateISO(today, 2),
      time: '09:00',
      durationMinutes: 150,
      category: 'family',
      priority: 'urgent',
      completed: false,
      reminderEnabled: true,
      createdAt: offsetDateISO(today, -7),
    },
    {
      id: 'm-soon-2',
      title: 'อ่านหนังสือการเงินส่วนบุคคล 2 บท',
      description: 'สรุปแนวคิดการจัดพอร์ตลงทุนระยะยาว',
      date: offsetDateISO(today, 3),
      time: '20:00',
      durationMinutes: 60,
      category: 'growth',
      priority: 'normal',
      completed: false,
      reminderEnabled: true,
      createdAt: offsetDateISO(today, -2),
    },
    {
      id: 'm-soon-3',
      title: 'ประชุมวางเป้าหมายชีวิตปีหน้า',
      description: 'ทบทวนเป้าหมายสุขภาพ อาชีพ และการเงินทั้งปี',
      date: offsetDateISO(today, 5),
      time: '10:30',
      durationMinutes: 90,
      category: 'growth',
      priority: 'high',
      completed: false,
      reminderEnabled: true,
      createdAt: offsetDateISO(today, -1),
    },
    {
      id: 'm-done-1',
      title: 'ปิดโปรเจกต์เว็บไซต์ลูกค้า',
      description: 'ส่งมอบไฟล์ครบถ้วนและออกใบแจ้งหนี้เรียบร้อย',
      date: offsetDateISO(today, -3),
      time: '16:00',
      durationMinutes: 120,
      category: 'work',
      priority: 'high',
      completed: true,
      reminderEnabled: true,
      createdAt: offsetDateISO(today, -10),
    },
  ];

  // Add completed & planned historical missions across all 12 months so monthly stats charts are rich
  const monthlyMissionTemplates: Array<{
    total: number;
    done: number;
    category: Mission['category'];
    title: string;
    duration: number;
  }> = [
    { total: 4, done: 3, category: 'work', title: 'ทบทวนเป้าหมายประจำเดือน', duration: 60 },
    { total: 5, done: 4, category: 'health', title: 'โปรแกรมดูแลสุขภาพประจำเดือน', duration: 50 },
    { total: 4, done: 4, category: 'finance', title: 'ปิดงบการเงินส่วนตัว', duration: 40 },
    { total: 5, done: 3, category: 'growth', title: 'เรียนคอร์สออนไลน์เพิ่มทักษะ', duration: 90 },
    { total: 6, done: 5, category: 'work', title: 'ส่งมอบงานตามกำหนดเวลา', duration: 75 },
    { total: 4, done: 4, category: 'family', title: 'กิจกรรมครอบครัวสุดสัปดาห์', duration: 120 },
    { total: 5, done: 4, category: 'health', title: 'วิ่งสะสมระยะทาง', duration: 45 },
    { total: 6, done: 5, category: 'work', title: 'วางแผนโปรเจกต์สำคัญ', duration: 80 },
    { total: 5, done: 4, category: 'growth', title: 'อ่านหนังสือพัฒนาตัวเอง', duration: 60 },
    { total: 6, done: 6, category: 'finance', title: 'ปรับสมดุลพอร์ตลงทุน', duration: 45 },
    { total: 5, done: 4, category: 'health', title: 'ตรวจสุขภาพฟันและร่างกาย', duration: 60 },
    { total: 3, done: 2, category: 'family', title: 'เตรียมแผนท่องเที่ยวสิ้นปี', duration: 55 },
  ];

  for (let month = 0; month < 12; month += 1) {
    if (month > currentMonth) break;
    const tpl = monthlyMissionTemplates[month];
    for (let i = 0; i < tpl.total; i += 1) {
      const day = Math.min(26, 2 + i * 4);
      if (month === currentMonth && day > today.getDate() - 1) continue;
      missions.push({
        id: `m-hist-${year}-${month}-${i}`,
        title: `${tpl.title} #${i + 1}`,
        description: 'ภารกิจที่วางแผนไว้ในรอบเดือน',
        date: toISODate(new Date(year, month, day)),
        time: i % 2 === 0 ? '09:30' : '19:00',
        durationMinutes: tpl.duration,
        category: tpl.category,
        priority: i === 0 ? 'high' : 'normal',
        completed: i < tpl.done,
        reminderEnabled: false,
        createdAt: toISODate(new Date(year, month, 1)),
      });
    }
  }

  // Monthly baseline transactions across the year for realistic income vs expense charts
  const transactions: Transaction[] = [];
  const monthlyFinancePattern = [
    { salary: 48000, freelance: 6500, food: 7800, housing: 11500, transport: 2600, shop: 3400, health: 1200, ent: 1900, save: 8000 },
    { salary: 48000, freelance: 4200, food: 7200, housing: 11500, transport: 2400, shop: 2900, health: 900, ent: 2100, save: 8000 },
    { salary: 48000, freelance: 9800, food: 8100, housing: 11600, transport: 2800, shop: 4100, health: 1500, ent: 2400, save: 10000 },
    { salary: 50000, freelance: 5000, food: 7600, housing: 11800, transport: 3100, shop: 5200, health: 1000, ent: 3200, save: 8000 },
    { salary: 50000, freelance: 8400, food: 7900, housing: 11500, transport: 2500, shop: 3100, health: 2200, ent: 1800, save: 10000 },
    { salary: 50000, freelance: 12000, food: 8400, housing: 11700, transport: 2700, shop: 3800, health: 1100, ent: 2600, save: 12000 },
    { salary: 50000, freelance: 7500, food: 7500, housing: 11600, transport: 2600, shop: 3300, health: 1300, ent: 2200, save: 10000 },
    { salary: 50000, freelance: 10500, food: 8000, housing: 11800, transport: 2900, shop: 4500, health: 1600, ent: 2500, save: 11000 },
    { salary: 52000, freelance: 6000, food: 7700, housing: 11700, transport: 2500, shop: 3200, health: 1100, ent: 2000, save: 11000 },
    { salary: 52000, freelance: 9200, food: 8200, housing: 11900, transport: 2800, shop: 3900, health: 1400, ent: 2700, save: 12000 },
    { salary: 52000, freelance: 14500, food: 8600, housing: 11900, transport: 3000, shop: 6100, health: 1800, ent: 2900, save: 13000 },
    { salary: 52000, freelance: 11000, food: 6800, housing: 11800, transport: 2200, shop: 4800, health: 1500, ent: 2400, save: 12000 },
  ];

  for (let month = 0; month <= currentMonth; month += 1) {
    const p = monthlyFinancePattern[month];
    const isCurrent = month === currentMonth;

    transactions.push(
      {
        id: `tx-sal-${year}-${month}`,
        type: 'income',
        category: 'salary',
        amount: p.salary,
        date: toISODate(new Date(year, month, 1)),
        note: 'เงินเดือนประจำเดือน',
        paymentMethod: 'transfer',
        createdAt: toISODate(new Date(year, month, 1)),
      },
      {
        id: `tx-free-${year}-${month}`,
        type: 'income',
        category: 'freelance',
        amount: p.freelance,
        date: toISODate(new Date(year, month, Math.min(12, isCurrent ? Math.max(1, today.getDate() - 2) : 12))),
        note: 'งานออกแบบ / ที่ปรึกษาเสริม',
        paymentMethod: 'transfer',
        createdAt: toISODate(new Date(year, month, 12)),
      },
      {
        id: `tx-inv-${year}-${month}`,
        type: 'income',
        category: 'investment',
        amount: month % 3 === 2 ? 2800 : 1200,
        date: toISODate(new Date(year, month, Math.min(15, isCurrent ? Math.max(1, today.getDate() - 1) : 15))),
        note: 'เงินปันผลกองทุน / ดอกเบี้ยเงินฝาก',
        paymentMethod: 'transfer',
        createdAt: toISODate(new Date(year, month, 15)),
      },
      {
        id: `tx-house-${year}-${month}`,
        type: 'expense',
        category: 'housing',
        amount: p.housing,
        date: toISODate(new Date(year, month, 3)),
        note: 'ค่าเช่าที่พักและค่าน้ำไฟอินเทอร์เน็ต',
        paymentMethod: 'transfer',
        createdAt: toISODate(new Date(year, month, 3)),
      },
      {
        id: `tx-food-${year}-${month}`,
        type: 'expense',
        category: 'food',
        amount: isCurrent ? p.food - 1200 : p.food,
        date: toISODate(new Date(year, month, Math.min(8, isCurrent ? today.getDate() : 8))),
        note: 'ค่าอาหาร กาแฟ และของใช้ครัวเรือน',
        paymentMethod: 'wallet',
        createdAt: toISODate(new Date(year, month, 8)),
      },
      {
        id: `tx-trans-${year}-${month}`,
        type: 'expense',
        category: 'transport',
        amount: p.transport,
        date: toISODate(new Date(year, month, Math.min(10, isCurrent ? today.getDate() : 10))),
        note: 'ค่าน้ำมัน รถไฟฟ้า และทางด่วน',
        paymentMethod: 'wallet',
        createdAt: toISODate(new Date(year, month, 10)),
      },
      {
        id: `tx-shop-${year}-${month}`,
        type: 'expense',
        category: 'shopping',
        amount: p.shop,
        date: toISODate(new Date(year, month, Math.min(14, isCurrent ? today.getDate() : 14))),
        note: 'ซื้อของใช้ส่วนตัวและอุปกรณ์ทำงาน',
        paymentMethod: 'credit',
        createdAt: toISODate(new Date(year, month, 14)),
      },
      {
        id: `tx-health-${year}-${month}`,
        type: 'expense',
        category: 'health_exp',
        amount: p.health,
        date: toISODate(new Date(year, month, Math.min(16, isCurrent ? today.getDate() : 16))),
        note: 'ฟิตเนส วิตามิน และดูแลสุขภาพ',
        paymentMethod: 'credit',
        createdAt: toISODate(new Date(year, month, 16)),
      },
      {
        id: `tx-ent-${year}-${month}`,
        type: 'expense',
        category: 'entertainment',
        amount: p.ent,
        date: toISODate(new Date(year, month, Math.min(17, isCurrent ? today.getDate() : 17))),
        note: 'ดูหนัง สตรีมมิง และมื้อพิเศษกับเพื่อน',
        paymentMethod: 'wallet',
        createdAt: toISODate(new Date(year, month, 17)),
      },
      {
        id: `tx-save-${year}-${month}`,
        type: 'expense',
        category: 'saving_transfer',
        amount: p.save,
        date: toISODate(new Date(year, month, 5)),
        note: 'โอนเข้ากองทุนฉุกเฉินและ DCA',
        paymentMethod: 'transfer',
        createdAt: toISODate(new Date(year, month, 5)),
      },
    );

    if (isCurrent) {
      transactions.push(
        {
          id: `tx-recent-food-1`,
          type: 'expense',
          category: 'food',
          amount: 420,
          date: offsetDateISO(today, 0),
          note: 'มื้อกลางวันกับทีม + กาแฟเย็น',
          paymentMethod: 'wallet',
          createdAt: offsetDateISO(today, 0),
        },
        {
          id: `tx-recent-food-2`,
          type: 'expense',
          category: 'food',
          amount: 780,
          date: offsetDateISO(today, -1),
          note: 'ซื้อผลไม้และของสดเข้าบ้าน',
          paymentMethod: 'cash',
          createdAt: offsetDateISO(today, -1),
        },
      );
    }
  }

  const savingsGoals: SavingsGoal[] = [
    {
      id: 'sg-1',
      name: 'เงินสำรองฉุกเฉิน 6 เดือน',
      targetAmount: 180000,
      currentAmount: 128000,
      targetDate: `${year + 1}-06-30`,
      color: '#059669',
    },
    {
      id: 'sg-2',
      name: 'ทริปเที่ยวญี่ปุ่นครอบครัว',
      targetAmount: 90000,
      currentAmount: 54000,
      targetDate: `${year + 1}-11-15`,
      color: '#4F46E5',
    },
    {
      id: 'sg-3',
      name: 'อัปเกรดคอมพิวเตอร์ทำงาน',
      targetAmount: 55000,
      currentAmount: 38500,
      targetDate: `${year + 1}-04-01`,
      color: '#D97706',
    },
  ];

  return {
    missions,
    transactions,
    budgetPlan: {
      monthlyIncomeTarget: 60000,
      monthlySavingsGoal: 15000,
      categoryLimits: {
        food: 8000,
        transport: 3500,
        housing: 12500,
        shopping: 4500,
        health_exp: 2500,
        entertainment: 3000,
        saving_transfer: 15000,
        other_expense: 2000,
      },
    },
    savingsGoals,
    dismissedAlertIds: [],
    darkMode: false,
  };
}
