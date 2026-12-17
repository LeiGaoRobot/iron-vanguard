// Friend nicknames stay in the open data context. Never pass them back to game.js.
const canvas = wx.getSharedCanvas();
const g = canvas.getContext('2d');
let sequence = 0;
function draw(rows, message) {
  g.fillStyle = '#091924'; g.fillRect(0, 0, 960, 460);
  g.font = 'bold 28px sans-serif'; g.textBaseline = 'middle';
  g.textAlign = 'center'; g.fillStyle = '#8eb3c4'; g.fillText(message, 480, 36);
  rows.slice(0, 7).forEach((r, i) => {
    const y = 93 + i*55;
    g.fillStyle = i < 3 ? '#ffc260' : '#d9eef6';
    g.textAlign = 'left'; g.fillText(String(i+1), 64, y);
    g.fillText(r.name, 150, y, 510); g.textAlign = 'right'; g.fillText(r.score + ' 波', 890, y);
  });
}
function scoreOf(data, key) {
  const field = (data.KVDataList || []).find(v => v.key === key);
  const n = Number(field && field.value);
  return Number.isSafeInteger(n) && n > 0 ? n : 0;
}
wx.onMessage(({ key, score, submit }) => {
  if (!/^waves_(easy|normal|hard)$/.test(key)) return;
  const id = ++sequence;
  const fail = () => { if (id === sequence) draw([], '好友榜暂不可用，请稍后重试'); };
  const list = () => wx.getFriendCloudStorage({ keyList: [key], fail, success(res) {
    if (id !== sequence) return;
    const rows = res.data.map(d => ({ name: d.nickname || '机师', score: scoreOf(d, key) }))
      .filter(r => r.score).sort((a,b) => b.score - a.score);
    draw(rows, rows.length ? '好友最高纪录 · 前七名' : '暂无好友成绩 · 可提交自己的纪录');
  } });
  draw([], submit ? '正在提交纪录' : '正在读取好友成绩');
  try {
    if (!submit || !Number.isSafeInteger(score) || score <= 0) return list();
    wx.getUserCloudStorage({ keyList: [key], fail, success(res) {
      if (id !== sequence) return;
      if (scoreOf(res, key) >= score) return list();
      wx.setUserCloudStorage({ KVDataList: [{ key, value: String(score) }], success: list, fail });
    } });
  } catch { fail(); }
});
