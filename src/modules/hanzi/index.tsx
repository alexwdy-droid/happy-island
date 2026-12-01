import { LegacyIslandHost } from '../../core/LegacyIslandHost';
import './hanzi.css';
import { templateHtml } from './template';
import { mount } from './controller';

export default function HanziIsland() {
  return <LegacyIslandHost id="hanzi" html={templateHtml} mount={mount} />;
}
