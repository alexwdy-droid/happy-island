import { LegacyIslandHost } from '../../core/LegacyIslandHost';
import './phonics.css';
import { templateHtml } from './template';
import { mount } from './controller';

export default function PhonicsIsland() {
  return <LegacyIslandHost id="phonics" html={templateHtml} mount={mount} />;
}
