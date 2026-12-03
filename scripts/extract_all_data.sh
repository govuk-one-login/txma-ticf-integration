#!/usr/bin/env bash
# Extracts audit data quarter by quarter, from a fixed start date until today.
# Uses only POSIX shell arithmetic and `date +` formats so it behaves the same
# on macOS (BSD date) and Linux, under bash or zsh.

if [ -z "$1" ]
then
  echo "Need to provide a Jira ticket"
  exit 1
fi

ticket="$1"

# Fixed point in time the extraction starts from (first quarter is partial)
START_YEAR=2022
START_MONTH=6
START_DAY=23

today_ymd="$(date +'%Y%m%d')"
today_slash="$(date +'%Y/%m/%d')"

echo "Extracting data from $(printf '%04d/%02d/%02d' "$START_YEAR" "$START_MONTH" "$START_DAY") to $today_slash for ticket $ticket"

year=$START_YEAR
month=$START_MONTH
day=$START_DAY
quarter=$(( (START_MONTH - 1) / 3 + 1 ))

while true
do
  # Last day of the current quarter (quarter ends never vary with leap years)
  case "$quarter" in
    1) end_month=3;  end_day=31 ;;
    2) end_month=6;  end_day=30 ;;
    3) end_month=9;  end_day=30 ;;
    *) end_month=12; end_day=31 ;;
  esac

  start_slash="$(printf '%04d/%02d/%02d' "$year" "$month" "$day")"
  end_ymd=$(( year * 10000 + end_month * 100 + end_day ))
  last_batch=false

  if [ "$end_ymd" -ge "$today_ymd" ]
  then
    # Current quarter is still in progress: stop at today
    end_slash="$today_slash"
    last_batch=true
  else
    end_slash="$(printf '%04d/%02d/%02d' "$year" "$end_month" "$end_day")"
  fi

# For testing
#  echo "${ticket}q${quarter}${year}" --daterange "${start_slash}-${end_slash}"
  npm run cli retrieve-audit-data -- "${ticket}q${quarter}${year}" --daterange "${start_slash}-${end_slash}" || exit 1

  if [ "$last_batch" = true ]
  then
    break
  fi

  # Advance to the first day of the next quarter
  if [ "$quarter" -eq 4 ]
  then
    quarter=1
    year=$(( year + 1 ))
  else
    quarter=$(( quarter + 1 ))
  fi
  month=$(( (quarter - 1) * 3 + 1 ))
  day=1
done
