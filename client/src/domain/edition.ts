export type Source = {
  id: string;
  title: string;
  kind: string;
  url: string | null;
};
export type Issue = {
  id: string;
  title: string;
  short: string;
  summary: string;
  paragraphs: string[];
  sources: Source[];
};
export type Edition = {
  id: string;
  revision: string;
  kind: string;
  date: string;
  title: string;
  topics: string[];
  audioNotice: string;
  issues: Issue[];
};
export type Segment = {
  issueId: string;
  start: number;
  end: number;
  textSha256: string;
};
export type AudioManifest = {
  editionId: string;
  revision: string;
  duration: number;
  segments: Segment[];
};

export function validateEdition(edition: Edition, audio: AudioManifest) {
  if (edition.id !== audio.editionId || edition.revision !== audio.revision)
    throw new Error("회차와 오디오 버전이 다릅니다.");
  if (!edition.issues.length || edition.issues.length !== audio.segments.length)
    throw new Error("이슈와 오디오 구간 수가 다릅니다.");
  if (
    new Set(edition.issues.map((issue) => issue.id)).size !==
    edition.issues.length
  )
    throw new Error("중복 이슈 ID입니다.");
  if (!Number.isFinite(audio.duration) || audio.duration <= 0)
    throw new Error("오디오 길이를 확인하세요.");
  let end = 0;
  audio.segments.forEach((segment, index) => {
    if (
      segment.issueId !== edition.issues[index].id ||
      !Number.isFinite(segment.start) ||
      !Number.isFinite(segment.end) ||
      Math.abs(segment.start - end) > 0.001 ||
      segment.end <= segment.start ||
      segment.end > audio.duration + 0.001
    )
      throw new Error("오디오 구간이 이슈와 일치하지 않습니다.");
    end = segment.end;
  });
  if (Math.abs(end - audio.duration) > 0.001)
    throw new Error("회차의 끝과 마지막 구간이 다릅니다.");
}

export function segmentAt(segments: Segment[], time: number) {
  const bounded = Number.isFinite(time) ? Math.max(0, time) : 0;
  return (
    segments.find((s) => bounded >= s.start && bounded < s.end) ??
    segments[segments.length - 1]
  );
}

export function clampTime(time: number, duration: number) {
  return Number.isFinite(time) ? Math.min(duration, Math.max(0, time)) : 0;
}

export function formatTime(time: number) {
  const seconds = Math.max(0, Math.floor(time));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
