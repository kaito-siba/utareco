# UtaReco 実装仕様（MVP v1 / v2移行方針）

## 1. 目的
UtaReco は、カラオケや楽曲演奏の録音と管理を行うモバイルアプリである。録音終了時にローカル楽曲データとの類似度判定を行い、候補を提示し、録音と楽曲の紐づけを半自動化する。

## 2. スコープ（今回のMVP）
- 録音の開始・停止・保存
- ローカル楽曲の手動登録
- 録音終了時の類似度候補提示（上位N件）
- 候補からの手動確定による録音-楽曲リンク作成
- 最小プレイヤー（再生/停止、シャッフル、リピート状態の保持）

## 3. 非スコープ
- 外部API連携
- クラウド同期
- 高度な推薦学習モデル

## 4. 技術方針
- Framework: Expo + React Native + TypeScript
- Routing: expo-router（file-based routing）
- Formatting/Lint: Biome
- Test: Jest + @testing-library/react-native
- Audio: expo-audio 系APIを利用
- Persistence: expo-sqlite
- すべてローカル処理で完結

## 5. ディレクトリ方針
- `app/`: ルーティング配下の画面
- `src/domain`: ドメイン型
- `src/infrastructure`: DB・実装詳細
- `src/features`: ユースケース/機能単位
- `src/shared`: 共通定数・型ユーティリティ

## 6. ドメインモデル
- Song
  - id: string
  - title: string
  - artist?: string
  - durationSec?: number
  - createdAt: string
- Recording
  - id: string
  - fileUri: string
  - durationSec: number
  - recordedAt: string
  - status: 'draft' | 'analyzed' | 'linked'
- SimilaritySuggestion
  - recordingId: string
  - songId: string
  - score: number
  - rank: number
  - featureVersion: string
- RecordingLink
  - recordingId: string
  - songId: string
  - confidence: number
  - decidedBy: 'user' | 'auto'
  - decidedAt: string

## 7. DBスキーマ（SQLite）
- songs
  - id TEXT PRIMARY KEY
  - title TEXT NOT NULL
  - artist TEXT
  - duration_sec INTEGER
  - created_at TEXT NOT NULL
- recordings
  - id TEXT PRIMARY KEY
  - file_uri TEXT NOT NULL
  - duration_sec INTEGER NOT NULL
  - recorded_at TEXT NOT NULL
  - status TEXT NOT NULL
- recording_features
  - recording_id TEXT PRIMARY KEY
  - feature_json TEXT NOT NULL
  - feature_version TEXT NOT NULL
  - FOREIGN KEY(recording_id) REFERENCES recordings(id) ON DELETE CASCADE
- similarity_suggestions
  - recording_id TEXT NOT NULL
  - song_id TEXT NOT NULL
  - score REAL NOT NULL
  - rank INTEGER NOT NULL
  - feature_version TEXT NOT NULL
  - PRIMARY KEY(recording_id, song_id, feature_version)
  - FOREIGN KEY(recording_id) REFERENCES recordings(id) ON DELETE CASCADE
  - FOREIGN KEY(song_id) REFERENCES songs(id) ON DELETE CASCADE
- recording_links
  - recording_id TEXT PRIMARY KEY
  - song_id TEXT NOT NULL
  - confidence REAL NOT NULL
  - decided_by TEXT NOT NULL
  - decided_at TEXT NOT NULL
  - FOREIGN KEY(recording_id) REFERENCES recordings(id) ON DELETE CASCADE
  - FOREIGN KEY(song_id) REFERENCES songs(id) ON DELETE CASCADE

インデックス:
- `idx_songs_title` on songs(title)
- `idx_recordings_recorded_at` on recordings(recorded_at)
- `idx_similarity_recording_rank` on similarity_suggestions(recording_id, rank)

## 8. 類似度判定 v1（現行）
- 特徴量: 簡易ベクトル（durationSec, titleLength, artistLength など）
- 指標: コサイン類似度
- 処理:
  1. 録音停止
  2. 録音特徴量の生成
  3. 全曲特徴量とコサイン計算
  4. 上位N件（N=5）を保存

注記: 本MVPでは音声DSPの厳密抽出は行わず、構造を先に固定する。

## 8.1 類似度判定 v2（Essentia導入後）
- 目的: 録音終了後に、メタ情報ではなく実録音ファイルの波形から特徴量を抽出する。
- 入力:
  - `recorder.stop()` で取得した `fileUri`（実録音）
  - `durationSec`（録音実測長）
- 処理:
  1. 録音停止後、`fileUri` の実録音波形をEssentia統合コードで解析する。
  2. Essentiaが有効な `FeatureVector` を返した場合は、その値を `recording_features` 保存と類似度計算に使用する。
  3. Essentia抽出が失敗した場合（例: 例外、`null`/`undefined`、不正値）は、v1同等の `buildRecordingFeatureVector` をfallbackとして使う。
  4. 類似度計算と候補保存は既存フロー（上位N件保存）を維持する。
- fallback方針:
  - fallbackは「録音処理を止めない」ことを最優先とし、候補提示まで必ず到達させる。
  - fallback時でも `recordings.status` は `analyzed` へ更新する。
- `featureVersion` 運用:
  - `featureVersion` は「どの特徴量仕様で保存/比較したか」を表す互換キーとして扱う。
  - v2運用では依存注入で `featureVersion` を固定設定し、`recording_features.feature_version` と `similarity_suggestions.feature_version` に同一値を保存する。
  - fallback時も同一 `featureVersion` を保存し、抽出経路の成否（Essentia成功/失敗）はログまたはメトリクスで追跡する。

## 9. 画面要件
- `(tabs)/record`
  - 録音開始/停止
  - 直近録音の候補一覧表示
  - 楽曲リンク確定
- `(tabs)/library`
  - 楽曲一覧
  - 楽曲作成フォーム
  - 楽曲に紐づく録音一覧
- `(tabs)/player`
  - 録音再生/停止
  - シャッフル切替
  - リピート切替

## 10. 受け入れ条件
- 録音から候補提示、手動確定までUI上で完了
- 紐づけ済み録音をライブラリから確認できる
- `npm run lint` が通る
- `npm run test` が通る（watchなしのCI実行にも対応）

## 11. 実装上の固定ルール
- 画面から直接DBアクセスしない
- repository 経由でデータ操作
- ユースケース層で業務ロジック集約
- 外部通信は禁止
