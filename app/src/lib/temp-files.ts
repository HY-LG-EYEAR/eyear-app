import { File, Paths } from 'expo-file-system';

/**
 * 얼굴 사진·목소리 녹음 임시 파일 관리.
 * 생체정보는 집 안의 EYEAR 기기(노드)에만 두는 게 원칙(R-10)이라, 폰에도 남기지 않는다.
 * 등록 화면을 나가거나 다시 찍을 때 지운다.
 */

/** 파일들을 지운다. 이미 없거나 지우지 못해도 화면은 계속 돌아가게 조용히 넘어간다 */
export function deleteTempFiles(uris: (string | null | undefined)[]) {
  for (const uri of uris) {
    if (!uri) continue;
    try {
      const file = new File(uri);
      if (file.exists) file.delete();
    } catch {
      // 지우지 못한 파일은 아이폰이 캐시를 정리할 때 함께 지워진다
    }
  }
}

/**
 * 녹음기가 같은 파일 이름을 다시 쓸 수 있어서, 녹음이 끝날 때마다 고유한 이름으로 옮긴다.
 * (안 옮기면 5문장이 모두 마지막 녹음 하나를 가리킬 수 있음)
 */
export function keepRecording(uri: string, index: number) {
  const ext = uri.split('.').pop() || 'm4a';
  const target = new File(Paths.cache, `eyear_voice_${Date.now()}_${index + 1}.${ext}`);
  const source = new File(uri);
  source.moveSync(target);
  return source.uri; // move 뒤에는 새 위치를 가리킴
}
