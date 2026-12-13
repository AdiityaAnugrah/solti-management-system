import type {FastifyInstance} from 'fastify';
import {z} from 'zod';
import {requirePermission} from './auth.js';
import {hasPermission} from './rbac.js';
import {rows} from './db.js';
import {businessDate} from './domain/inventory.js';
import {chartDates,utcDayBounds,buildOperationalChart,type DailyProduction,type DailySales} from './domain/charts.js';
export async function registerDashboardCharts(app:FastifyInstance){
 app.get('/api/v1/dashboard/charts',async req=>{
  const user=requirePermission(req,'dashboard.read'),q=z.object({days:z.enum(['7','30']).default('7')}).strict().parse(req.query),days=Number(q.days) as 7|30;
  const dates=chartDates(businessDate(),days),bounds=utcDayBounds(dates[0],dates.at(-1)!);const production=hasPermission(user,'production.read'),sales=hasPermission(user,'sales.read');
  const produced=production?await rows("SELECT DATE_FORMAT(DATE_ADD(completed_at,INTERVAL 7 HOUR),'%Y-%m-%d') day,SUM(COALESCE(good_qty,0)) good,SUM(COALESCE(bad_qty,0)) bad FROM production_orders WHERE status='completed' AND completed_at>=? AND completed_at<? GROUP BY day ORDER BY day",[bounds.start,bounds.end]):[];
  // Sum posted line deltas, never a recap's requested total; avoids double counting.
  const sold=sales?await rows(`SELECT DATE_FORMAT(sc.business_date,'%Y-%m-%d') day,
   SUM(l.quantity-COALESCE((SELECT SUM(rl.quantity) FROM sale_return_lines rl WHERE rl.sale_line_id=l.id),0)) sold
   FROM sale_lines l JOIN sales s ON s.id=l.sale_id JOIN sales_scopes sc ON sc.id=s.scope_id
   WHERE s.status='posted' AND sc.business_date>=? AND sc.business_date<=? GROUP BY day ORDER BY day`,[dates[0],dates.at(-1)]):[];
  return buildOperationalChart(dates,produced as DailyProduction[],sold as DailySales[],production,sales);
 });
}
