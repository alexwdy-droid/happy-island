import { ZhVoiceBar } from '../../components/ZhVoiceBar';
import { LegacyIslandHost } from '../../core/LegacyIslandHost';
import './kata.css';
import { templateHtml } from './template';
import { mount } from './controller';

export default function KataIsland() {
  return (
    <>
      <ZhVoiceBar lang="ja" />
      <LegacyIslandHost id="kata" html={templateHtml} mount={mount} />
    </>
  );
}
