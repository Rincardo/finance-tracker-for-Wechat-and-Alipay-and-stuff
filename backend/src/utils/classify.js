const EXPENSE_RULES = [
  { category: '餐饮', keywords: ['美团', '饿了么', '麦当劳', 'kfc', '肯德基', '星巴克', '外卖', '餐厅', '食堂', '奶茶', '咖啡', '火锅', '烧烤', '小吃', '快餐', '便利店', '711', '全家', '罗森', '盒马', '叮咚', '每日优鲜', '瑞幸'] },
  { category: '交通', keywords: ['滴滴', '高铁', '地铁', '公交', '打车', '加油', '停车', '出租', '飞机', '机票', '火车', '汽车票', '哈啰', '美团单车', '青桔', '顺风车', '专车', '网约车', '铁路', '航空', '东航', '南航', '国航'] },
  { category: '购物', keywords: ['京东', '淘宝', '天猫', '拼多多', '苏宁', '国美', '唯品会', '购物', '商城', '超市', '沃尔玛', '家乐福', '永辉', '大润发', 'costco', '山姆'] },
  { category: '住房', keywords: ['房租', '物业', '水费', '电费', '燃气', '宽带', '网费', '暖气', '热水', '房贷', '月租'] },
  { category: '娱乐', keywords: ['游戏', '电影', '演唱会', 'netflix', 'spotify', '爱奇艺', '优酷', '腾讯视频', '哔哩哔哩', 'b站', 'steam', '网易云', 'apple music', '会员', 'vip', '抖音', '快手', 'ktv'] },
  { category: '医疗', keywords: ['医院', '药店', '诊所', '挂号', '药品', '体检', '口腔', '牙科', '眼科', '药房', '大药房'] },
  { category: '教育', keywords: ['学费', '培训', '课程', '图书', '书店', '教育', '学习', '新东方', '好未来', '作业帮', '猿辅导', 'coursera', 'udemy'] },
  { category: '数码', keywords: ['苹果', 'apple', 'iphone', '华为', '小米', '电脑', '手机', '数码', '充电', '耳机', '键盘', '鼠标', '显示器', '平板', 'ipad'] },
  { category: '服装', keywords: ['优衣库', 'uniqlo', 'h&m', 'zara', '耐克', 'nike', '阿迪', 'adidas', '服装', '衣服', '鞋', '李宁', '安踏', '特步'] },
  { category: '旅行', keywords: ['酒店', '民宿', '携程', '去哪儿', '飞猪', '途牛', '景区', '门票', '旅游'] },
];

const INCOME_RULES = [
  { category: '工资', keywords: ['工资', '薪资', '薪水', '月薪', '基本工资', '实发', '代发工资'] },
  { category: '奖金', keywords: ['奖金', '年终奖', '绩效', '提成', '激励'] },
  { category: '理财', keywords: ['利息', '理财', '基金', '股票', '分红', '收益', '余额宝', '零钱通'] },
  { category: '兼职', keywords: ['兼职', '外包', '稿费', '劳务', '咨询费'] },
  { category: '报销', keywords: ['报销', '退款', '退货'] },
  { category: '红包', keywords: ['红包', '转账', '微信红包', '支付宝红包', '压岁钱'] },
];

function autoClassify(description, isIncome) {
  const text = (description || '').toLowerCase();
  const rules = isIncome ? INCOME_RULES : EXPENSE_RULES;
  for (const rule of rules) {
    if (rule.keywords.some(k => text.includes(k.toLowerCase()))) {
      return rule.category;
    }
  }
  return '其他';
}

module.exports = { autoClassify };
