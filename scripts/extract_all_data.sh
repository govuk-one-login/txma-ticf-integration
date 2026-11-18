if [ -z "$1" ]
then
  echo "Need to provide a Jira ticket"
  exit
fi

echo "Extracting data from 2022/06/23 to $(date +'%Y/%m/%d') for ticket $1"

npm run cli retrieve-audit-data -- "$1q22022" --daterange "2022/06/23-2022/06/30"
npm run cli retrieve-audit-data -- "$1q32022" --daterange "2022/07/01-2022/09/30"
npm run cli retrieve-audit-data -- "$1q42022" --daterange "2022/10/01-2022/12/31"

npm run cli retrieve-audit-data -- "$1q12023" --daterange "2023/01/01-2023/03/31"
npm run cli retrieve-audit-data -- "$1q22023" --daterange "2023/04/01-2023/06/30"
npm run cli retrieve-audit-data -- "$1q32023" --daterange "2023/07/01-2023/09/30"
npm run cli retrieve-audit-data -- "$1q42023" --daterange "2023/10/01-2023/12/31"

npm run cli retrieve-audit-data -- "$1q12024" --daterange "2024/01/01-2024/03/31"
npm run cli retrieve-audit-data -- "$1q22024" --daterange "2024/04/01-2024/06/30"
npm run cli retrieve-audit-data -- "$1q32024" --daterange "2024/07/01-2024/09/30"
npm run cli retrieve-audit-data -- "$1q42024" --daterange "2024/10/01-2024/12/31"

npm run cli retrieve-audit-data -- "$1q12025" --daterange "2025/01/01-2025/03/31"
npm run cli retrieve-audit-data -- "$1q22025" --daterange "2025/04/01-2025/06/30"
npm run cli retrieve-audit-data -- "$1q32025" --daterange "2025/07/01-2025/09/30"
npm run cli retrieve-audit-data -- "$1q42025" --daterange "2025/10/01-2025/12/31"

npm run cli retrieve-audit-data -- "$1q12026" --daterange "2026/01/01-2026/03/31"
npm run cli retrieve-audit-data -- "$1q22026" --daterange "2026/04/01-2026/06/30"
npm run cli retrieve-audit-data -- "$1q32026" --daterange "2026/07/01-2026/09/30"
npm run cli retrieve-audit-data -- "$1q42026" --daterange "2026/10/01-$(date +'%Y/%m/%d')"
