import React from 'react';
import {Page,Card,Copy} from '../../components/Practical';
export default function LabTrendsScreen({route}:any){const data=route.params.trendsData;return <Page title="Lab history comparison"><Copy>{data.message}</Copy>{!data.trends?.length&&<Copy>No comparable numeric values yet.</Copy>}{data.trends?.map((t:any,i:number)=><Card key={i}><Copy>{t.parameter} ({t.unit})</Copy>{t.points.map((p:any,j:number)=><Copy key={j}>{new Date(p.date).toLocaleDateString()} · {p.value} {p.unit}</Copy>)}</Card>)}</Page>}
