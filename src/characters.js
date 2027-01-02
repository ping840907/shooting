export const CHARACTERS = {
  kai: {
    id: 'kai',
    name: '彈指阿凱',
    title: '鉛筆盒裡的狙擊手',
    role: '蓄力反彈 × 翻花繩',
    color: '#ea5b2b',
    accentHex: 0xea5b2b,
    passiveName: '橡皮筋張力（蓄力增分）',
    passiveDesc: '雙手拉開蓄力提升射速、傷害與命中得分；每彈射一次傷害與得分減半（拉滿 30 秒才會彈到自己彩蛋！）。',
    fireLabel: '蓄力彈射',
    fireIcon: '🎯',
    skills: {
      primary: {
        name: '蓄力彈射',
        comic: '啪！',
        desc: '雙手拉開蓄力越高得分越高（滿蓄 100 傷），每彈射一次傷害與得分減半。',
        cooldown: 0.28,
      },
      skill1: {
        name: '五指齊射',
        icon: '🖐️',
        comic: '啪啪啪啪啪！',
        desc: '張開手掌向前一次射出五指上的 5 條橡皮筋（輕微散射）。',
        cooldown: 6,
      },
      skill2: {
        name: '翻花繩反彈',
        icon: '🪢',
        comic: '翻花繩展開！反彈！',
        desc: '防禦面朝方向並向面朝方向反彈，持續展開至再次按下或出招解除，解除後進入 2 秒冷卻。',
        cooldown: 2,
      },
      ult: {
        name: '橡皮筋大球',
        icon: '🌈',
        comic: '咚！超級彈力！',
        desc: '拋出彩虹大球，彈跳不造成傷害，第 2 次彈跳後短暫引爆造成距離越近傷害越高的範圍濺射！',
        cooldown: 14,
      },
    },
  },
  chalky: {
    id: 'chalky',
    name: '值日生小粉',
    title: '黑板前的迷霧魔術師',
    role: '板擦標記 × 結界防禦',
    color: '#2d8a75',
    accentHex: 0x2d8a75,
    passiveName: '板擦偵測 × 自霧不認帳（輸一半）',
    passiveDesc: '板擦與大招濃霧會標記範圍內對手；僅在自己製造的煙霧中被擊中時可不認帳，氣勢與得分皆減半！',
    fireLabel: '粉筆飛鏢',
    fireIcon: '🖍️',
    skills: {
      primary: {
        name: '彩色粉筆飛鏢',
        comic: '叩！',
        desc: '輪換白、黃、粉紅粉筆投擲，命中炸出粉塵（不造成標記）。',
        cooldown: 0.34,
      },
      skill1: {
        name: '拍板擦煙幕',
        icon: '💨',
        comic: '拍拍！標記！',
        desc: '丟出板擦爆開立體 3D 粉筆灰濃霧（7 秒）並同步標記霧中對手。',
        cooldown: 7,
      },
      skill2: {
        name: '粉筆結界屏障',
        icon: '🚧',
        comic: '不准過這條線！',
        desc: '在身前畫 3 人寬固定屏障（5 秒），阻擋對手與敵方投射物，施放者與自身投射物可穿過！',
        cooldown: 8.5,
      },
      ult: {
        name: '板擦大霧陣',
        icon: '🌪️',
        comic: '大掃除濃霧！',
        desc: '以自身為中心展開超大彩色濃霧（8.5 秒），標記煙霧範圍內對手！',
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
    passiveName: '想像力共鳴（連擊特效）',
    passiveDesc: '子彈存在於腦中，射擊零延遲！單發 15 傷（需 7 發打倒 1 靶），連擊越高特效越浮誇！',
    fireLabel: '砰！射擊',
    fireIcon: '👉',
    skills: {
      primary: {
        name: '「砰！」手指手槍',
        comic: '砰！',
        desc: '零延遲光速命中（15 傷，7 發打倒 1 靶），畫出漫畫雷射與指尖吹煙。',
        cooldown: 0.24,
      },
      skill1: {
        name: '雙指噠噠噠',
        icon: '✨',
        comic: '噠噠噠！咻咻！',
        desc: '雙手手指槍 3.2 秒超高速連發（射速 +50%，每發 15 傷）。',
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
        comic: '轟——！！手指砲！',
        desc: '雙手合併射出貫穿教室的彩虹漫畫光束（80 傷，會被粉筆結界擋下）！',
        cooldown: 15,
      },
    },
  },
  dog: {
    id: 'dog',
    name: '校狗小黃',
    title: '三年二班榮譽校狗',
    role: '全向飛撲 × 搖尾封技',
    color: '#d9822b',
    accentHex: 0xd9822b,
    passiveName: '好動搖尾巴（360° 飛撲充能）',
    passiveDesc: '支援 360° 走位與飛身撲擊（最多存 3 次、冷卻短，撲擊中不可疊加施放）。',
    fireLabel: '狂熱舔舔',
    fireIcon: '👅',
    skills: {
      primary: {
        name: '狂熱舔舔',
        comic: '舔！好癢啦！',
        desc: '近身（2.15m）高速吐舌狂舔，噴出愛心泡泡讓對手笑到投降。',
        cooldown: 0.28,
      },
      skill1: {
        name: '全向飛撲',
        icon: '🐾',
        comic: '飛身撲擊！汪！',
        desc: '朝移動方向 360° 飛撲（存 3 次、施放中不可疊加，充能更快）。',
        cooldown: 1.8,
        maxCharges: 3,
      },
      skill2: {
        name: '搖尾巴',
        icon: '🐕',
        comic: '啪噠！暈了吧！',
        desc: '轉身甩動後半身尾巴橫掃（3.1m），命中短暫封鎖目標攻擊與技能（3 秒）！',
        cooldown: 7.5,
      },
      ult: {
        name: '暴風撒嬌',
        icon: '🌪️',
        comic: '汪汪汪！暴風撒嬌！',
        desc: '切換俯瞰視角！小黃化作風暴在圓形範圍四處亂竄，實體模型撞擊造成傷害（會被障礙物與防禦技擋住，期間亦會受傷）。',
        cooldown: 15,
      },
    },
  },
};

export const CHARACTER_ORDER = ['kai', 'chalky', 'bang', 'dog'];

export function getDossierTabHtml(tab) {
  if (tab === 'concept') {
    return `
      <h3>🎯 遊戲願景：把下課十分鐘的想像力做成陀螺儀 FPS</h3>
      <p>
        靈感來自童年下課鐘響後的那十分鐘——沒有真實武器、沒有暴力與傷害，大家隨手拿著鉛筆盒裡的橡皮筋、黑板上的粉筆與板擦、
        比出手指槍大喊「砰！」，甚至連溜進教室討摸摸的<strong>校狗小黃</strong>也一起加入，用純粹的想像力與歡笑把教室變成冒險戰場。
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
            <td><strong>被點到出局 (Tagged!)</strong> — 對方笑喊「算你贏啦！」「好癢投降！」坐回課桌休息 5 秒</td>
          </tr>
          <tr>
            <td>武器與近戰</td>
            <td><strong>橡皮筋、彩色粉筆、拍板擦煙霧、空氣手指槍、校狗飛撲與狂舔</strong></td>
          </tr>
          <tr>
            <td>防禦與反制</td>
            <td><strong>「我有防護罩！」空氣盾、阿凱「翻花繩反彈」＆ 校狗「張嘴接住！」</strong></td>
          </tr>
        </tbody>
      </table>
      <p>
        在三倍寬敞的午後大教室裡擺放了 10 位「同學角色靶」（阿凱、小粉、小翔、小黃的分身，有待機、踱步、投擲、受擊與倒地動作）、3 架「紙飛機」與 7 座教室遮蔽物（白板立牌、書櫃、電視推車、課桌椅堡壘、佈告欄與置物櫃），
        阿凱的橡皮筋可藉著遮蔽物與牆面打出真實拋物線反彈，也能展開「翻花繩反彈」把對手射擊彈回去！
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
      <h3>🧩 四位角色與互動循環</h3>
      ${cards}
      <div class="triangle-wrap">
        <strong style="display:block;margin-bottom:8px;">四角色互動相剋概念（對戰版平衡核心）</strong>
        <svg viewBox="0 0 520 198" style="max-width:500px;width:100%;height:auto;">
          <defs>
            <marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0 1 L10 5 L0 9 Z" fill="#22262c" />
            </marker>
          </defs>
          <rect x="24" y="16" width="150" height="36" rx="10" fill="#fff0e6" stroke="#22262c" stroke-width="2.5"/>
          <text x="99" y="39" text-anchor="middle" font-weight="900" font-size="13" fill="#22262c">彈指阿凱（橡皮筋）</text>

          <rect x="346" y="16" width="150" height="36" rx="10" fill="#e7f4fd" stroke="#22262c" stroke-width="2.5"/>
          <text x="421" y="39" text-anchor="middle" font-weight="900" font-size="13" fill="#22262c">中二指槍小翔</text>

          <rect x="24" y="130" width="150" height="36" rx="10" fill="#e5f6f2" stroke="#22262c" stroke-width="2.5"/>
          <text x="99" y="153" text-anchor="middle" font-weight="900" font-size="13" fill="#22262c">值日生小粉（煙霧）</text>

          <rect x="346" y="130" width="150" height="36" rx="10" fill="#fff6df" stroke="#22262c" stroke-width="2.5"/>
          <text x="421" y="153" text-anchor="middle" font-weight="900" font-size="13" fill="#22262c">校狗小黃（全向飛撲）</text>

          <!-- Kai -> Bang -->
          <path d="M178 34 L340 34" stroke="#22262c" stroke-width="2.2" marker-end="url(#arr)"/>
          <text x="260" y="24" text-anchor="middle" font-size="10.5" font-weight="700" fill="#ea5b2b">彈射繞盾・翻花繩反彈</text>

          <!-- Bang -> Chalky -->
          <path d="M366 56 L158 126" stroke="#22262c" stroke-width="2" stroke-dasharray="4 3" marker-end="url(#arr)"/>
          <rect x="210" y="76" width="100" height="18" rx="4" fill="#fffdf7"/>
          <text x="260" y="89" text-anchor="middle" font-size="10.5" font-weight="700" fill="#2c8bd6">光速打斷拍板擦</text>

          <!-- Chalky -> Kai -->
          <path d="M99 126 L99 58" stroke="#22262c" stroke-width="2.2" marker-end="url(#arr)"/>
          <text x="48" y="96" text-anchor="middle" font-size="10.5" font-weight="700" fill="#2d8a75">煙霧遮狙擊</text>

          <!-- Dog -> Bang -->
          <path d="M421 126 L421 58" stroke="#22262c" stroke-width="2.2" marker-end="url(#arr)"/>
          <text x="472" y="96" text-anchor="middle" font-size="10.5" font-weight="700" fill="#d9822b">飛撲＋搖尾封技</text>

          <!-- Chalky <-> Dog -->
          <path d="M178 148 L340 148" stroke="#22262c" stroke-width="2.2" marker-end="url(#arr)"/>
          <text x="260" y="184" text-anchor="middle" font-size="11" font-weight="700" fill="#2d8a75">粉筆結界限走位 ／ 搖尾巴封鎖放招</text>
        </svg>
      </div>
    `;
  }

  if (tab === 'gyro') {
    return `
      <h3>🎯 標準 1:1 FPS 視角規格 ＋ 陀螺儀與全角色 360° 移動</h3>
      <p>
        視角控制全面採用<strong>標準第一人稱射擊遊戲（FPS）規格</strong>：滑鼠與觸控拖曳維持即時 1:1 零平滑手感，<strong>僅陀螺儀套用平滑</strong>以濾除手持微震，並保留完整上下 <strong>±89° 全視角</strong>（向下俯視不受限）：
      </p>
      <ul class="dossier-skill-list">
        <li><strong>電腦標準 FPS 鎖定滑鼠瞄準：</strong>點擊教室畫面即可進入 Pointer Lock 滑鼠視角（左鍵射擊／蓄力、<code>Space</code> 跳躍、按 <code>ESC</code> 釋放游標），未鎖定時亦可直接拖曳 1:1 轉動視角。</li>
        <li><strong>手機 Player-Space 陀螺儀：</strong>自動偵測 iOS 13+ 權限與 Android 原生感測器，採用無延遲增量四元數轉換，360° 旋轉與向下俯看皆流暢不跳動；按「🎯 校準」或 <code>R</code> 立即回正。</li>
        <li><strong>全角色 360° 自由移動與跳躍：</strong>四位角色皆能透過 <code>WASD</code>／方向鍵或左下角觸控方向盤穿梭、按 <code>Space</code> 或跳躍鍵起跳（右側射擊鍵旁預留滑動瞄準空間，技能以扇形排列在射擊鍵左上方）。</li>
        <li><strong>複數按鍵與多點觸控同步：</strong>採用實體鍵位 <code>KeyboardEvent.code</code> 與獨立 <code>pointerId</code> 追蹤，支援邊按住移動鍵、邊蓄力開火滑動瞄準、同時按 <code>Q / E / F</code> 放招與跳躍，且不受中文輸入法干擾。</li>
      </ul>
    `;
  }

  return `
    <h3>🗺️ 後續完整對戰系統擴充藍圖</h3>
    <div class="phase-list">
      <div class="phase-card">
        <strong>Phase 1｜企劃書與 3D 教室互動原型（✅ 目前版本）</strong>
        完整午後 3D 教室場景、陀螺儀校準引擎、四位角色（阿凱、小粉、小翔、校狗小黃）專屬 3D 第一人稱手模與全部 16 招技能特效、360° 水平衝刺走位、漫畫狀聲詞與 Web Audio 合成音效。
      </div>
      <div class="phase-card">
        <strong>Phase 2｜AI 同學對戰與「老師巡堂」事件</strong>
        加入會躲在木頭課桌後方探頭反擊的 AI 同學（支援 1v1 與四人混戰），並加入經典突發事件——走廊傳來高跟鞋腳步聲時，全場必須立刻「假裝寫功課」（小黃則要乖乖趴下裝睡）！
      </div>
      <div class="phase-card">
        <strong>Phase 3｜GitHub Pages 免後端 P2P 好友連線</strong>
        透過 WebRTC（PeerJS）輸入 4 碼班級房號即可與朋友手機即時配對，讓大家拿著手機在瀏覽器中展開零延遲的跨螢幕陀螺儀教室大戰。
      </div>
    </div>
  `;
}
