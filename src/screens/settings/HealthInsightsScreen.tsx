import React from 'react';
import {Page,Card,Copy} from '../../components/Practical';
export default function HealthInsightsScreen({route}:any){const data=route.params.insights;return <Page title="Your tracking summary"><Copy>This summary is calculated from saved records, not a medical analysis.</Copy>{(data.insights||[]).map((x:string,i:number)=><Card key={i}><Copy>{x}</Copy></Card>)}</Page>}
