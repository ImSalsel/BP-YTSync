import React, { useEffect, useState } from 'react';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import LinkIcon from '@mui/icons-material/Link';
import { IconButton } from '../ui/styled';
import { BlurredCode, CodeContainer, CodeLabel } from './styled';
import type { CodeDisplayProps } from './types';

/** Code of a private room plus an invite link that contains it. */
const CodeDisplay: React.FC<CodeDisplayProps> = ({ roomId, code }) => {
  const [visible, setVisible] = useState(false);
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const copy = async (what: 'code' | 'link') => {
    const inviteLink = `${window.location.origin}/room/${encodeURIComponent(roomId)}?code=${code}`;
    try {
      await navigator.clipboard.writeText(what === 'code' ? code : inviteLink);
      setCopied(what);
    } catch {
      setVisible(true); // clipboard blocked – at least show the code
    }
  };

  return (
    <CodeContainer data-testid="code-display">
      <CodeLabel>Code</CodeLabel>
      <BlurredCode
        type="button"
        $visible={visible}
        onClick={() => setVisible((previous) => !previous)}
        title={visible ? 'Hide code' : 'Show code'}
        data-testid="room-code"
      >
        {code}
      </BlurredCode>
      <IconButton type="button" onClick={() => void copy('code')} title={copied === 'code' ? 'Copied!' : 'Copy code'}>
        <ContentCopyIcon fontSize="small" />
      </IconButton>
      <IconButton
        type="button"
        onClick={() => void copy('link')}
        title={copied === 'link' ? 'Copied!' : 'Copy invite link'}
      >
        <LinkIcon fontSize="small" />
      </IconButton>
      {copied && <CodeLabel role="status">Copied!</CodeLabel>}
    </CodeContainer>
  );
};

export default CodeDisplay;
