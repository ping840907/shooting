export const CHARACTERS = {
  kai: {
    id: 'kai',
    name: '彈指阿凱',
    title: '鉛筆盒裡的狙擊手',
    role: '蓄力狙擊 × 物理反彈',
    color: '#ea5b2b',
    accentHex: 0xea5b2b,
    passiveName: '橡皮筋張力（長按蓄力）',
    passiveDesc: '按住開火可拉長橡皮筋提升射速與平直度；拉過頭會彈回自己大拇指跳「哎呀！」',
    fireLabel: '蓄力彈射',
    fireIcon: '🎯',
    skills: {
      primary: {
        name: '單發彈射',
        comic: '啪！',
        desc: '輕點拋物線速射，長按蓄力變高速狙擊。',
        cooldown: 0.28,
      },
      skill1: {
        name: '木尺五連發',
        icon: '📏',
        comic: '啪啪啪啪啪！',
        desc: '30 公分木尺套上 5 條橡皮筋扇形齊射。',
        cooldown: 6,
      },
      skill2: {
        name: '黑板反彈線',
        icon: '⚡',
        comic: '彈！咻啪！',
        desc: '高彈性粗黃橡皮筋，撞牆或課桌最多反彈 2 次。',
        cooldown: 7.5,
      },
      ult: {
        name: '橡皮筋大球',
        icon: '🌈',
        comic: '咚！超級彈力！',
        desc: '拋出彩虹橡皮筋大球，在教室狂彈 5 次震飛靶子。',
        cooldown: 14,
      },
    },
  },
  chalky: {
    id: 'chalky',
    name: '值日生小粉',
    title: '黑板前的迷霧魔術師',
    role: '粉筆標記 × 煙霧控場',
    color: '#2d8a75',
    accentHex: 0x2d8a75,
    passiveName: '粉筆灰偵測（穿霧標記）',
    passiveDesc: '彩色粉筆命中會留下發光標記，即使在板擦煙霧裡也能一眼看穿目標位置！',
    fireLabel: '粉筆飛鏢',
    fireIcon: '🖍️',
    skills: {
      primary: {
        name: '精準粉筆飛鏢',
        comic: '叩！',
        desc: '輪換白、黃、粉紅粉筆投擲，命中炸出粉塵並標記目標。',
        cooldown: 0.34,
      },
      skill1: {
        name: '拍板擦煙幕',
        icon: '💨',
        comic: '拍拍！咳咳！',
        desc: '丟出旋轉板擦爆開大片立體 3D 粉筆灰濃霧（7 秒）。',
        cooldown: 7,
      },
      skill2: {
        name: '粉筆結界線',
        icon: '🚧',
        comic: '不准過這條線！',
        desc: '在目標區劃出發光粉筆結界線，震懾並標記範圍內同學。',
        cooldown: 8.5,
      },
      ult: {
        name: '板擦暴風雪',
        icon: '🌪️',
        comic: '大掃除！沙沙沙—！',
        desc: '雙板擦狂拍＋撒滿整盒彩色粉筆，捲起全場彩霧並全面標記！',
        cooldown: 15,
      },
    },
  },
  bang: {
    id: 'bang',
    name: '中二指槍小翔',
    title: '光速嘴砲神槍手',
    role: '零延遲命中 × 空氣防護罩',
    color: '#2c8bd6',
    accentHex: 0x2c8bd6,
    passiveName: '想像力共鳴（連擊增幅）',
    passiveDesc: '子彈存在於腦中，射擊零延遲！連擊越高，指尖畫出的漫畫雷射與狀聲詞越浮誇！',
    fireLabel: '砰！射擊',
    fireIcon: '👉',
    skills: {
      primary: {
        name: '「砰！」手指手槍',
        comic: '砰！',
        desc: '零延遲光速命中，畫出漫畫虛線軌跡並從指尖吹煙。',
        cooldown: 0.24,
      },
      skill1: {
        name: '雙指噠噠噠',
        icon: '✨',
        comic: '噠噠噠！咻咻！',
        desc: '雙手手指槍進入 3.2 秒高速自動連發模式。',
        cooldown: 8,
      },
      skill2: {
        name: '我有防護罩！',
        icon: '🛡️',
        comic: '我有防護罩！',
        desc: '張開童年無敵空氣盾（4.5 秒），自動彈開飛來的紙團。',
        cooldown: 9.5,
      },
      ult: {
        name: '想像力手指砲',
        icon: '☄️',
        comic: '轟——！！太犯規啦！',
        desc: '雙手合併蓄力射出貫穿整間教室的彩虹漫畫雷射光束！',
        cooldown: 15,
      },
    },
  },
};

export const CHARACTER_ORDER = ['kai', 'chalky', 'bang'];

export function getDossierTabHtml(tab) {
  if (tab === 'concept') {
    return `
      <h3>🎯 遊戲願景：把下課十分鐘的想像力做成陀螺儀 FPS</h3>
      <p>
        靈感來自童年下課鐘響後的那十分鐘——沒有真實武器、沒有暴力與傷害，大家隨手拿著鉛筆盒裡的橡皮筋、黑板上的粉筆與板擦，
        甚至什麼都不拿、比出手指槍大喊「砰！你出局了！」，用純粹的想像力把教室變成冒險戰場。
      </p>
      <h3>🤝 不傷人的「童趣對戰規則」</h3>
      <table class="dossier-table">
        <thead>
          <tr>
            <th>傳統射擊遊戲</th>
            <th>《下課十分鐘》想像力轉譯</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>生命值 (HP)</td>
            <td><strong>氣勢值 (Vibe 100%)</strong> — 不流血、不疼痛，只有氣勢高低起伏</td>
          </tr>
          <tr>
            <td>擊倒 / 淘汰</td>
            <td><strong>被點到出局 (Tagged!)</strong> — 對方舉手喊「算你贏啦！」「犯規！」坐回課桌休息 5 秒</td>
          </tr>
          <tr>
            <td>子彈與手榴彈</td>
            <td><strong>橡皮筋、彩色粉筆、拍板擦煙霧、空氣手指槍</strong></td>
          </tr>
          <tr>
            <td>防彈盾牌</td>
            <td><strong>「我有防護罩！」口頭無敵宣告</strong> — 手繪藍白粉筆線條空氣盾</td>
          </tr>
        </tbody>
      </table>
      <p>
        在目前的互動原型裡，我們在三年二班午後教室中擺放了會躲在課桌後探頭的「紙板同學練習靶」與頭頂滑翔的「紙飛機標靶」，
        還會偶爾丟出無害小紙團讓你測試小翔的空氣防護罩！
      </p>
    `;
  }

  if (tab === 'characters') {
    const cards = CHARACTER_ORDER.map((id) => {
      const c = CHARACTERS[id];
      return `
        <div class="dossier-char-card">
          <div class="dossier-char-head">
            <strong>${c.name} — ${c.title}</strong>
            <span class="dossier-badge" style="background:${c.color}">${c.role}</span>
          </div>
          <p style="margin:0 0 6px;font-size:0.86rem;"><strong>專屬被動｜${c.passiveName}：</strong>${c.passiveDesc}</p>
          <ul class="dossier-skill-list">
            <li><strong>普攻｜${c.skills.primary.name}（${c.skills.primary.comic}）：</strong>${c.skills.primary.desc}</li>
            <li><strong>技能 1｜${c.skills.skill1.name}（${c.skills.skill1.comic}）：</strong>${c.skills.skill1.desc}</li>
            <li><strong>技能 2｜${c.skills.skill2.name}（${c.skills.skill2.comic}）：</strong>${c.skills.skill2.desc}</li>
            <li><strong>大招｜${c.skills.ult.name}（${c.skills.ult.comic}）：</strong>${c.skills.ult.desc}</li>
          </ul>
        </div>
      `;
    }).join('');

    return `
      <h3>🧩 三位首發角色與相剋循環</h3>
      ${cards}
      <div class="triangle-wrap">
        <strong style="display:block;margin-bottom:8px;">角色互動相剋概念（對戰版平衡核心）</strong>
        <svg viewBox="0 0 460 150" style="max-width:440px;width:100%;height:auto;">
          <defs>
            <marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0 1 L10 5 L0 9 Z" fill="#22262c" />
            </marker>
          </defs>
          <rect x="160" y="8" width="140" height="36" rx="10" fill="#fff0e6" stroke="#22262c" stroke-width="2.5"/>
          <text x="230" y="31" text-anchor="middle" font-weight="900" font-size="13" fill="#22262c">彈指阿凱（橡皮筋）</text>

          <rect x="20" y="102" width="150" height="36" rx="10" fill="#e7f4fd" stroke="#22262c" stroke-width="2.5"/>
          <text x="95" y="125" text-anchor="middle" font-weight="900" font-size="13" fill="#22262c">中二指槍小翔</text>

          <rect x="290" y="102" width="150" height="36" rx="10" fill="#e5f6f2" stroke="#22262c" stroke-width="2.5"/>
          <text x="365" y="125" text-anchor="middle" font-weight="900" font-size="13" fill="#22262c">值日生小粉（煙霧）</text>

          <path d="M180 46 L118 96" stroke="#22262c" stroke-width="2.2" marker-end="url(#arr)"/>
          <text x="86" y="66" text-anchor="middle" font-size="11" font-weight="700" fill="#ea5b2b">反彈繞過空氣盾</text>

          <path d="M342 96 L282 46" stroke="#22262c" stroke-width="2.2" marker-end="url(#arr)"/>
          <text x="374" y="66" text-anchor="middle" font-size="11" font-weight="700" fill="#2d8a75">煙霧遮蔽蓄力瞄準</text>

          <path d="M174 120 L282 120" stroke="#22262c" stroke-width="2.2" marker-end="url(#arr)"/>
          <text x="230" y="112" text-anchor="middle" font-size="11" font-weight="700" fill="#2c8bd6">光速命中打斷拍板擦</text>
        </svg>
      </div>
    `;
  }

  if (tab === 'gyro') {
    return `
      <h3>📱 瀏覽器陀螺儀 FPS 操控設計</h3>
      <p>
        在瀏覽器端製作陀螺儀射擊最關鍵的是<strong>「坐著也能輕鬆瞄準，不暈眩、不飄移」</strong>。
        本原型採用以下四層操控設計：
      </p>
      <ul class="dossier-skill-list">
        <li><strong>雙平台感測器整合：</strong>自動偵測 iOS 13+ 的 <code>DeviceOrientationEvent.requestPermission()</code> 使用者手勢授權流程，Android 裝置則可直接啟動。</li>
        <li><strong>任意坐姿一鍵校準 (Recenter)：</strong>點擊上方「🎯 校準」或按 <code>R</code>，系統會將你當下握持手機的角度重設為教室正前方 (0°, 0°)，不需要原地轉身 360°。</li>
        <li><strong>手抖平滑濾波 + 靈敏度倍率：</strong>透過指數平滑濾波（EMA）消除手腕微震，預設 <code>1.4x</code> 靈敏度，只需輕鬆微轉手腕即可橫掃黑板到窗邊。</li>
        <li><strong>電腦與平板無縫相容：</strong>沒有陀螺儀時自動支援滑鼠 Pointer Lock 第一人稱瞄準，也支援直接按住畫面拖曳轉向，開網頁就能立即試玩。</li>
      </ul>
    `;
  }

  return `
    <h3>🗺️ 後續完整對戰系統擴充藍圖</h3>
    <div class="phase-list">
      <div class="phase-card">
        <strong>Phase 1｜企劃書與 3D 教室互動原型（✅ 目前版本）</strong>
        完整午後 3D 教室場景、陀螺儀校準引擎、三位角色 3D 第一人稱手模與全部 12 招技能特效、漫畫狀聲詞、Web Audio 合成音效與紙板靶練習場。
      </div>
      <div class="phase-card">
        <strong>Phase 2｜AI 同學對戰與「老師巡堂」事件</strong>
        加入會躲在木頭課桌後方探頭反擊的 AI 同學（支援 1v1 與三人混戰），並加入經典突發事件——走廊傳來高跟鞋腳步聲時，全場必須立刻「假裝寫功課」否則會被記點！
      </div>
      <div class="phase-card">
        <strong>Phase 3｜GitHub Pages 免後端 P2P 好友連線</strong>
        透過 WebRTC（PeerJS）輸入 4 碼班級房號即可與朋友手機即時配對，讓兩人拿著手機在瀏覽器中展開零延遲的跨螢幕陀螺儀教室大戰。
      </div>
    </div>
  `;
}
