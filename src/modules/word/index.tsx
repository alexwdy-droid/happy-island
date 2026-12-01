import { ZhVoiceBar } from '../../components/ZhVoiceBar';
import { LegacyIslandHost } from '../../core/LegacyIslandHost';
import './word.css';
import { templateHtml } from './template';
import { mount } from './controller';

export default function WordIsland() {
  return (
    <>
      <ZhVoiceBar lang="en" />
      <LegacyIslandHost id="word" html={templateHtml} mount={mount} />
    </>
  );
}
