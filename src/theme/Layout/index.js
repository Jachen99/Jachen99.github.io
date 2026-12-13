import React from 'react';
import OriginalLayout from '@theme-original/Layout';
import {VisitorProvider} from '@site/src/components/Visitors/Statistics';

export default function Layout(props) {
  return <VisitorProvider><OriginalLayout {...props} /></VisitorProvider>;
}
