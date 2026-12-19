import { taxonomyLabels } from './reference-taxonomy.js';
import { ui } from './ui-language.js';
import { compareRoles, mechanism } from './comparison-roles.js?v=performance-compare1';

const AXES = [['制御プレーン', 'Control plane'], ['実行単位と配置', 'Workload placement'], ['運用で比較する点', 'Operational considerations']];
const EXPLANATIONS = [
  { ids: ['autosar-classic', 'autosar-adaptive'], summary: ["どちらも車載ソフトウェアの標準ですが、Classic はマイクロコントローラー向けの層、Adaptive は高性能 ECU のサービスとアプリを扱います。","Both are standards for automotive software. Classic defines layers for microcontrollers, while Adaptive addresses services and applications on high-performance ECUs."], points: [["Classic の図は Application SWC、RTE、BSW と ECU の接続を示します。","The Classic diagram shows Application SWCs, the RTE, BSW, and connections between ECUs."], ["Adaptive の図は ARA と通信・実行・永続化の機能を示します。","The Adaptive diagram shows the ARA and its communication, execution, and persistence capabilities."]] },
  { ids: ['edge-k3s', 'kubeedge'], summary: ["どちらもエッジでワークロードを動かす構成ですが、管理側と端末側の結び方が異なります。","Both run workloads at the edge, but they connect the management and device sides differently."], points: [["K3s の例は Server と Agent からなる自主管理クラスタです。","The K3s example is a self-managed cluster with a server and an agent."], ["KubeEdge の例は Kubernetes 管理側の CloudCore と端末側の EdgeCore を接続します。","The KubeEdge example connects CloudCore on the Kubernetes management side to EdgeCore on the device side."]] },
  { ids: ['automotive-grade-linux', 'android-automotive'], summary: ["どちらも車載アプリを動かす基盤です。図は AGL の Linux 層と、Android Automotive の車両 API・VHAL を中心に示します。","Both are platforms for automotive applications. The diagrams focus on AGL’s Linux layers and Android Automotive’s vehicle API and VHAL."], points: [["AGL の例は HMI、フレームワーク、サービスと Linux の層を示します。","The AGL example shows the HMI, frameworks, services, and Linux layers."], ["Android Automotive の例は Car Service、VHAL と模擬車両実装へのアクセスを示します。","The Android Automotive example shows Car Service, the VHAL, and access to a simulated vehicle implementation."]] },
  {
    ids: ['slack-real-time-messaging', 'kafka'],
    summary: ["どちらもイベントを送信元から複数の受信先へ届けます。Slack の記事は接続中のクライアントへの配信、Kafka の図はログと購読位置を扱います。","Both deliver events from a producer to multiple recipients. The Slack write-up covers delivery to connected clients; the Kafka diagram covers the log and consumer positions."],
    points: [["Slack の例では Channel Server から購読中の Gateway へ配信し、各 Gateway が WebSocket 接続へ転送します。","In the Slack example, a Channel Server sends events to subscribed Gateways, which forward them over WebSocket connections."], ["Kafka の例ではイベントをログに保存し、Consumer が購読位置に基づいて読み取ります。","In the Kafka example, events are stored in a log and consumers read from their respective positions."]],
  },
  {
    ids: ['monitoring-datadog', 'monitoring-newrelic'],
    summary: ["どちらもアプリやホストの情報を収集し、SaaS で調査と通知を行います。図では収集部品とサービス側の境界を比較できます。","Both collect application and host data and offer investigation and notifications as a service. The diagrams show the boundary between collectors and the hosted service."],
    points: [["Datadog の例ではホストの Agent がインフラ情報やログを収集し、APM Agent がトレースを受け取ります。","In the Datadog example, a host agent collects infrastructure data and logs, and the APM agent receives traces."], ["New Relic の例ではアプリ内 APM Agent とホストの Infrastructure Agent を使い、NRDB と NRQL で対象データを分析します。","In the New Relic example, an in-app APM agent and a host infrastructure agent collect data, which is analyzed through NRDB and NRQL."]],
  },
  {
    ids: ['kafka-streams', 'flink'],
    summary: ["どちらも状態を持つストリーム処理を扱います。図では Kafka Streams の変更ログと、Flink のチェックポイントを使った復旧を比較できます。","Both handle stateful stream processing. The diagrams compare recovery through Kafka Streams changelogs and Flink checkpoints."],
    points: [["Kafka Streams はアプリケーション内の処理トポロジーとローカル状態ストアを使います。","Kafka Streams uses an in-process topology and a local state store."], ["Flink の例はイベント時刻とウォーターマークでウィンドウを進め、状態と入力位置をチェックポイントから復元します。","The Flink example uses event time and watermarks to advance windows and restores state and input positions from a checkpoint."]],
  },
  {
    ids: ['kafka-connect', 'airbyte'],
    summary: ["どちらも外部データを取り込み、進捗を使って処理を再開します。図ではデータの受け渡し先と再開位置の扱いを比較できます。","Both ingest external data and record progress so they can resume. The diagrams show where data goes and how the resume position is handled."],
    points: [["Kafka Connect の例は変更イベントをログへ発行し、出力側が購読します。","Kafka Connect publishes changes to a log that the sink side subscribes to in this example."], ["Airbyte の例は Source と Destination の同期で、書き込みが確認された State を次の同期に渡します。","The Airbyte example syncs a source and destination and carries acknowledged state into the next sync."]],
  },
  {
    ids: ['amazon-eks', 'azure-aks'],
    summary: ["どちらも管理された Kubernetes の制御プレーンとノード群でアプリケーションを実行します。図ではノード群の分け方とサービスの担い手を比較できます。","Both run applications on nodes managed by a hosted Kubernetes control plane. The diagrams compare how nodes are grouped and who operates each layer."],
    points: [["EKS の図では Managed Node Group の EC2 にアプリケーションを配置します。","In the EKS diagram, the application runs on EC2 instances in a managed node group."], ["AKS の図では System と User のノードプールを分け、アプリケーションを User プールに配置します。","The AKS diagram separates system and user node pools and puts the application in the user pool."]],
  },
];
const PRODUCTS = {
  'amazon-eks': [
    ["AWS が Kubernetes の制御プレーンを運用する。","AWS operates the Kubernetes control plane."],
    ["Pod を配置する。図の Managed Node Group は利用者の AWS アカウント内の EC2 を使う。","Runs pods. The managed node group shown uses EC2 instances in the customer’s AWS account."],
    ["ノードグループのサブネット・容量・更新条件を決める。Fargate や Auto Mode では運用分担が変わる。","Choose node-group subnets, capacity, and update settings. Fargate and Auto Mode change the operational split."],
  ],
  'azure-aks': [
    ["Azure が Kubernetes の制御プレーンを運用する。","Azure operates the Kubernetes control plane."],
    ["Pod を配置する。System と User は AKS のノードプールモードで、基盤用とアプリ用の配置を分けられる。","Runs pods. AKS system and user node pool modes can separate platform and application workloads."],
    ["ノードプールごとに VM・スケール設定・更新方針を決める。アプリを System プールから分離するには配置条件も確認する。","Choose VMs, scaling, and updates per node pool. Check scheduling rules to keep apps out of the system pool."],
  ],
  'google-gke': [
    ["Google Cloud が Kubernetes の制御プレーンを運用する。","Google Cloud operates the Kubernetes control plane."],
    ["Pod を配置する。図は Standard のノードプールを使う。Autopilot では GKE がノードのプロビジョニングを担う。","Runs pods. The diagram uses Standard node pools. GKE provisions nodes in Autopilot mode."],
    ["Standard でノード構成を選ぶか、Autopilot でノード管理を委ねるかを決める。","Choose node configuration in Standard or delegate node management to Autopilot."],
  ],
  kubernetes: [
    ["API サーバー、etcd、コントローラー、スケジューラーがクラスタ状態を管理する。","The API server, etcd, controllers, and scheduler manage cluster state."],
    ["Deployment が希望状態を宣言し、スケジューラーと kubelet が Pod の配置と起動を担う。","A Deployment declares the desired state; the scheduler and kubelet place and start pods."],
    ["図の基本構成では、制御プレーン、ノード、ネットワークなどの運用方法を決める。","For the basic configuration shown, decide how to operate the control plane, nodes, and network."],
  ],
  openshift: [
    ["Kubernetes を基に、OpenShift が認証や Route などのプラットフォーム機能を組み合わせる。","OpenShift builds on Kubernetes and adds platform features such as authentication and Routes."],
    ["Deployment と Pod を使う。Route で Service を外部に公開できる。","Uses Deployments and pods. A Route can expose a Service externally."],
    ["Kubernetes の配置条件に加え、Route、Ingress Controller、DNS の構成を確認する。","Review Kubernetes scheduling alongside Route, ingress controller, and DNS configuration."],
  ],
  k3s: [
    ["K3s Server が Kubernetes の制御プレーンを実行する。図は単一 Server 構成で、組み込み SQLite はその構成で使えるデータストアの一例。","K3s Server runs the Kubernetes control plane. The diagram shows one server, with embedded SQLite as one supported datastore."],
    ["Kubernetes の Pod を配置し、対象ノードの kubelet が起動する。","Kubernetes schedules pods and the kubelet on the selected node starts them."],
    ["単一 Server の停止に備える要件がある場合は、データストアと Server の HA 構成を検討する。","If the server must tolerate failure, consider a highly available server and datastore configuration."],
  ],
  rke2: [
    ["RKE2 Server が Kubernetes の制御プレーンを実行し、図の構成では etcd を使う。","RKE2 Server runs the Kubernetes control plane and uses etcd in the example."],
    ["Agent が固定登録アドレス経由で参加し、選ばれたノードの kubelet が Pod を起動する。","Agents join through a fixed registration address; the kubelet on the selected node starts each pod."],
    ["固定登録アドレス、Server の可用性、etcd の定足数を設計する。","Plan the registration address, server availability, and etcd quorum."],
  ],
  'amazon-ecs': [
    ["AWS が ECS のスケジューラーと制御プレーンを運用する。","AWS operates the ECS scheduler and control plane."],
    ["Service が Task Definition に沿った Task の希望数を維持する。Task は Fargate や EC2 上で実行できる。","A Service maintains the desired number of tasks from a task definition. Tasks can run on Fargate or EC2."],
    ["実行容量を Fargate に委ねるか、EC2 の容量や配置を管理するかを決める。","Choose Fargate-managed capacity or manage EC2 capacity and placement."],
  ],
  nomad: [
    ["Nomad Server がクラスタ状態を保持し、評価とスケジューリングを行う。","Nomad servers store cluster state, evaluate jobs, and schedule workloads."],
    ["Job の Task Group を Allocation として Client に割り当てる。タスクの再起動と再配置は別のポリシー。","A task group is assigned to a client as an allocation. Restart and rescheduling policies are separate."],
    ["Client の容量、ドライバー、再起動と再配置のポリシーを確認する。","Review client capacity, drivers, and restart and rescheduling policies."],
  ],
  'docker-swarm': [
    ["Swarm Manager が Raft でクラスタ状態を管理し、タスクを配置する。","Swarm managers maintain cluster state with Raft and place tasks."],
    ["Service の希望状態に合わせ、Task を Worker へ配置する。停止した Task は必要に応じて置き換える。","Tasks are placed on workers to match the service’s desired state and replaced when needed."],
    ["Manager の定足数と Worker の配置条件を確認する。公開ポートは routing mesh などの方式を選ぶ。","Review manager quorum and worker placement. Published ports depend on the selected mode, such as routing mesh."],
  ],
};

/* 比較対象は「同じ位置づけで、中身が違うもの」に限る。
   1. 分類（category）が同じ製品の概要図どうし。reference.compare があれば、その値が同じものだけ（同じ分類でも位置づけが違うものを外す）。
   2. 分類にまだ製品の整理（role）がない図は、下の組み合わせだけ。同じ役割の別製品・別方式に限る。
   同じ製品の概要と詳細、関連が薄いだけの図は対象にしない。 */
const PAIRS = [
  ['車載ソフトウェアの標準', ['autosar-classic', 'autosar-adaptive']],
  ['車載アプリの基盤', ['automotive-grade-linux', 'android-automotive']],
  ['エッジの実行基盤', ['edge-k3s', 'kubeedge', 'aws-iot-greengrass']],
  ['アプリとインフラの監視', ['monitoring-datadog', 'monitoring-newrelic', 'monitoring-prometheus']],
  ['マネージド Kubernetes', ['amazon-eks', 'azure-aks', 'google-gke']],
  ['Kubernetes のディストリビューション', ['kubernetes', 'openshift', 'k3s', 'rke2']],
  ['コンテナのオーケストレーター', ['amazon-ecs', 'nomad', 'docker-swarm']],
  ['GitOps によるデプロイ', ['argo-cd', 'flux-cd']],
  ['インフラのコード化', ['terraform', 'opentofu', 'pulumi']],
  ['外部データの取り込みと再開', ['kafka-connect', 'airbyte']],
  ['ストリーム処理の状態管理', ['kafka-streams', 'flink']],
  ['クエリ性能の診断', ['snowflake-query-performance', 'databricks-sql-performance']],
  ['クラスタリングと読み飛ばし', ['snowflake-optima-internals', 'databricks-liquid-clustering-internals']],
  ['カタログが発行する一時認証情報', ['snowflake-iceberg-vended-credentials', 'databricks-unity-vended-credentials']],
  ['組織間のデータ共有', ['snowflake-secure-sharing', 'databricks-open-sharing']],
];

export function comparisonCandidates(registry, currentId) {
  const result = new Map();
  const byId = new Map(registry.map(entry => [entry.id, entry]));
  const current = byId.get(currentId);
  if (!current) return [];
  function add(id, topic) {
    if (id === currentId || !byId.has(id)) return;
    if (!result.has(id)) result.set(id, { entry: byId.get(id), topics: [] });
    result.get(id).topics.push(topic);
  }
  for (const [topic, ids] of PAIRS) if (ids.includes(currentId)) ids.forEach(id => add(id, topic));
  const ref = current.reference || {};
  if (ref.category && ref.role === 'overview' && ref.product) {
    const key = r => r.compare || r.category;
    for (const entry of registry) {
      const r = entry.reference || {};
      if (entry.id !== currentId && r.domain === ref.domain && r.category === ref.category && r.role === 'overview'
        && r.product && r.product !== ref.product && key(r) === key(ref)) add(entry.id, ref.category);
    }
  }
  return [...result.values()];
}

export function renderReferenceComparison(container, current, candidates, loadModel) {
  let target, reversed = false, dimension = '2';
  function showList(restoreId) {
    container.innerHTML = `<h3 class="ref-origin"></h3><p>${ui('比較する対象を選んでください。', 'Choose a target to compare.')}</p><div class="ref-compare-options"></div>`;
    container.querySelector('.ref-origin').textContent = current.name;
    const options = container.querySelector('.ref-compare-options');
    for (const { entry, topics } of candidates) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'b ref-candidate';
      const name = document.createElement('strong'), reason = document.createElement('small');
      name.textContent = entry.name;
      reason.textContent = taxonomyLabels('compare', topics).join(ui(' ／ ', ' / '));
      button.append(name, reason);
      button.addEventListener('click', () => {
        target = entry; reversed = false;
        showPair(topics);
      });
      options.append(button);
      if (entry.id === restoreId) button.focus();
    }
  }

  function showPair(topics) {
    container.innerHTML = `
      <div class="ref-compare-controls">
        <button type="button" class="b" data-list>${ui('← 対象を選び直す', '← Choose another target')}</button>
        <button type="button" class="b" data-swap>${ui('⇄ 左右を入れ替え', '⇄ Swap sides')}</button>
        <div class="seg ref-dim" role="group" aria-label="${ui('図の表示', 'Diagram view')}"><button type="button" data-dim="2">2D</button><button type="button" data-dim="3">3D</button></div>
      </div>
      <h3 class="ref-topic"></h3>
      <section class="ref-assistance" aria-label="${ui('比較の解説', 'Comparison guide')}"><h3>${ui('比較の解説', 'Comparison guide')}</h3><p role="status">${ui('解説を読み込み中…', 'Loading comparison guide…')}</p></section>
      <div class="ref-role-picker" role="group" aria-label="${ui('図で照合する役割', 'Roles to highlight in both diagrams')}"><p role="status">${ui('部品の対応を読み込み中…', 'Matching components…')}</p></div>
      <div class="ref-compare-grid">
        <section><h4></h4><div class="ref-mechanism" aria-live="polite"></div><iframe></iframe><a target="_blank" rel="noopener">${ui('構成図を開く ↗', 'Open architecture diagram ↗')}</a></section>
        <section><h4></h4><div class="ref-mechanism" aria-live="polite"></div><iframe></iframe><a target="_blank" rel="noopener">${ui('構成図を開く ↗', 'Open architecture diagram ↗')}</a></section>
      </div>
      <table class="ref-compare-table" aria-label="${ui('比較ポイント', 'Comparison points')}"><thead></thead><tbody></tbody></table>`;
    container.querySelector('.ref-topic').textContent = taxonomyLabels('compare', topics).join(ui(' ／ ', ' / '));
    const back = container.querySelector('[data-list]');
    back.onclick = () => showList(target.id);
    back.focus();
    const table = container.querySelector('table');
    const picker = container.querySelector('.ref-role-picker');
    const frames = [...container.querySelectorAll('.ref-compare-grid iframe')];
    const base = [current, target];
    const loaded = Promise.allSettled(base.map(loadModel));
    const assistance = container.querySelector('.ref-assistance');
    let pairModels, comparison, selected = 0;
    function markFrame(frame, side) {
      const parts = new Map();
      comparison.groups.forEach((group, index) => {
        group.sides[side].forEach(id => parts.set(id, [index + 1, group.label, group.difference]));
      });
      comparison.other[side].forEach(id => parts.set(id, [0, ui('対応未確認', 'Unmatched')]));
      frame.dataset.comparison = JSON.stringify({ model: base[side].id, active: selected + 1, parts: [...parts] });
      frame.contentWindow?.dispatchEvent(new Event('comparison-change'));
    }
    function showRole() {
      if (!comparison) return;
      picker.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(Number(b.value) === selected)));
      frames.forEach((frame, position) => {
        const side = reversed ? 1 - position : position;
        const group = comparison.groups[selected];
        const ids = group ? group.sides[side] : comparison.other[side];
        const info = frame.previousElementSibling, item = pairModels[side];
        const title = document.createElement('strong');
        title.textContent = (group ? (selected + 1) + '　' : '◇　') +
          (ids.map(id => item.model.nodes[id].label || id).join(ui('、', ', ')) || ui('該当する部品なし', 'No matching component'));
        info.replaceChildren(title);
        if (group) {
          const text = document.createElement('p');
          text.textContent = mechanism(item, ids);
          if (group.difference) {
            const reason = document.createElement('small');
            reason.textContent = '△ ' + group.difference;
            info.prepend(reason);
          }
          if (text.textContent !== ids.map(id => item.model.nodes[id].label || id).join(ui('、', ', '))) info.append(text);
        }
        markFrame(frame, side);
      });
    }
    loaded.then(results => {
      if (!container.contains(picker)) return;
      if (results.some(r => r.status !== 'fulfilled')) {
        picker.textContent = ui('モデルを読み込めず、部品の対応を表示できませんでした。', 'Could not load the models or show matching components.');
        return;
      }
      pairModels = results.map((result, i) => ({ id: base[i].id, model: result.value }));
      comparison = compareRoles(pairModels);
      const explanation = EXPLANATIONS.find(item => item.ids.every(id => base.some(entry => entry.id === id)));
      const title = document.createElement('h3');
      title.textContent = ui('比較の解説', 'Comparison guide');
      const note = document.createElement('p');
      note.className = 'sub';
      note.textContent = explanation ? ui('事前に用意した解説です。構成図に示した例を説明しています。', 'This guide explains the examples shown in the diagrams.') : ui('モデルに記載された役割と実装例から組み立てた解説です。', 'This guide is based on model roles and implementation examples.');
      assistance.replaceChildren(title, note);
      if (explanation) {
        const summary = document.createElement('p');
        summary.textContent = ui(...explanation.summary);
        const list = document.createElement('ul');
        explanation.points.forEach(point => { const item = document.createElement('li'); item.textContent = ui(...point); list.append(item); });
        assistance.append(summary, list);
        const sources = document.createElement('p');
        sources.className = 'sub';
        sources.append(ui('参照資料\u3000', 'References: '));
        base.forEach((entry, index) => {
          if (index) sources.append(' / ');
          const link = document.createElement('a');
          link.href = 'research.html?doc=' + encodeURIComponent('docs/reference-' + entry.id + '.md');
          link.target = '_blank'; link.rel = 'noopener';
          link.textContent = entry.name;
          sources.append(link);
        });
        assistance.append(sources);
      } else {
        const summary = document.createElement('p');
        summary.textContent = ui('比較の観点は「' + topics.join('」「') + '」です。', 'Comparison topics: ' + taxonomyLabels('compare', topics).join(', '));
        assistance.append(summary);
        const list = document.createElement('ul');
        const groups = comparison.groups.filter(group => group.difference).slice(0, 3);
        for (const group of groups) {
          const item = document.createElement('li');
          const descriptions = base.map((entry, side) => [entry.name, mechanism(pairModels[side], group.sides[side])]);
          item.textContent = ui(
            group.label + 'について、' + descriptions.map(([name, description]) => name + 'では' + description).join(' / '),
            group.label + ': ' + descriptions.map(([name, description]) => name + ': ' + description).join(' / '));
          list.append(item);
        }
        if (list.children.length) assistance.append(list);
        else {
          const item = document.createElement('p');
          item.textContent = comparison.groups.length
            ? ui('共通する役割として、' + comparison.groups.map(group => group.label).join(ui('、', ', ')) + 'を図で照合できます。',
              'Highlight shared roles in both diagrams: ' + comparison.groups.map(group => group.label).join(', ') + '.')
            : ui('モデルから対応を確認できる部品はありません。各図の構成とシナリオを確認してください。', 'No matching components could be identified in the models. See each diagram and its scenarios.');
          assistance.append(item);
        }
        const sources = document.createElement('p');
        sources.className = 'sub';
        sources.append(ui('モデルの資料\u3000', 'Model sources: '));
        pairModels.forEach((item, index) => {
          if (index) sources.append(' / ');
          const source = item.model.sources?.find(path => /^docs\/[a-z0-9-]+\.md$/.test(path));
          if (!source) { sources.append(base[index].name + ui('（資料未指定）', ' (no source specified)')); return; }
          const link = document.createElement('a');
          link.href = 'research.html?doc=' + encodeURIComponent(source); link.target = '_blank'; link.rel = 'noopener'; link.textContent = base[index].name;
          sources.append(link);
        });
        assistance.append(sources);
      }
      const hint = document.createElement('p');
      hint.textContent = comparison.groups.length ? ui('同じ番号は共通の役割、△ は実現方法や構成の違いを示します。役割を選ぶと両方の図で強調します。', 'Matching numbers indicate a shared role. △ indicates a difference in implementation. Select a role to highlight it in both diagrams.')
        : ui('この2つの図では、対応を確認できた共通の役割がありません。', 'No shared roles were identified in these diagrams.');
      picker.replaceChildren(hint);
      function button(value, label) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'b small'; b.value = String(value); b.textContent = label;
        b.onclick = () => { selected = value; showRole(); };
        picker.append(b);
      }
      comparison.groups.forEach((group, i) => button(i, (i + 1) + '　' + group.label + (group.difference ? ' △' : '')));
      if (comparison.other.some(ids => ids.length)) button(-1, ui('◇ 対応未確認', '◇ Unmatched'));
      selected = comparison.groups.length ? Math.max(0, comparison.groups.findIndex(g => g.difference)) : -1;
      showRole();
    });
    let tableVersion = 0;
    const entries = () => reversed ? [target, current] : [current, target];
    function drawDiagrams() {
      container.querySelectorAll('[data-dim]').forEach(b => {
        const on = b.dataset.dim === dimension;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', String(on));
      });
      container.querySelectorAll('.ref-compare-grid section').forEach((section, side) => {
        const entry = entries()[side], iframe = section.querySelector('iframe');
        section.querySelector('h4').textContent = entry.name;
        iframe.title = ui(entry.name + 'の構成図', entry.name + ' architecture diagram');
        const url = new URL(location.pathname, location.origin);
        url.hash = '/m/' + encodeURIComponent(entry.id) + '/struct?d=' + dimension;
        section.querySelector('a').href = url.href;
        url.searchParams.set('preview', 'reference');
        url.searchParams.set('model', entry.id);
        url.searchParams.set('dim', dimension);
        url.hash += '&w=cloud';
        if (iframe.src !== url.href) iframe.src = url.href;
      });
    }
    async function drawTable() {
      const version = ++tableVersion, pair = entries();
      const body = table.tBodies[0];
      table.tHead.replaceChildren(); body.replaceChildren();
      function row(parent, values) {
        const tr = parent.insertRow();
        values.forEach((value, i) => {
          const heading = parent === table.tHead;
          const cell = document.createElement(heading || i === 0 ? 'th' : 'td');
          if (heading || i === 0) cell.scope = heading ? 'col' : 'row';
          cell.textContent = value;
          tr.append(cell);
        });
      }
      row(table.tHead, [ui('比較の観点', 'Comparison axis'), ...pair.map(e => e.name)]);
      if (pair.every(e => Object.hasOwn(PRODUCTS, e.id))) {
        AXES.forEach((axis, i) => row(body, [ui(...axis), ...pair.map(e => ui(...PRODUCTS[e.id][i]))]));
        return;
      }
      body.insertRow().insertCell().textContent = ui('比較内容を読み込み中…', 'Loading comparison…');
      const loadedModels = await loaded;
      const results = reversed ? [...loadedModels].reverse() : loadedModels;
      if (!container.contains(table) || version !== tableVersion) return;
      body.replaceChildren();
      const fields = [
        [ui('図の対象', 'Diagram scope'), m => m.description],
        [ui('構成要素', 'Components'), m => Object.values(m.nodes).map(n => n.label).join(ui('、', ', '))],
        [ui('処理シナリオ', 'Scenarios'), m => m.scenarios?.map(s => s.label).join(ui(' ／ ', ' / '))],
        [ui('設計上の着目点', 'Design considerations'), m => m.reference?.objectives?.join(ui(' ／ ', ' / '))],
        [ui('実装例', 'Implementations'), m => m.implementations?.map(s => s.label).join(ui(' ／ ', ' / '))],
      ];
      for (const [label, read] of fields) {
        const values = results.map(r => r.status === 'fulfilled' ? read(r.value) : ui('読み込み失敗', 'Failed to load'));
        if (values.some(Boolean)) row(body, [label, ...values.map(v => v || ui('記載なし', 'Not specified'))]);
      }
    }
    container.querySelector('[data-swap]').onclick = () => { reversed = !reversed; drawDiagrams(); showRole(); drawTable(); };
    container.querySelectorAll('[data-dim]').forEach(b => {
      b.onclick = () => { dimension = b.dataset.dim; drawDiagrams(); };
    });
    drawDiagrams(); drawTable();
  }
  showList();
}
