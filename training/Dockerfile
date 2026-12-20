FROM python:3.12-slim
WORKDIR /repo/training
COPY requirements.txt ./
RUN pip install --no-cache-dir --extra-index-url https://download.pytorch.org/whl/cpu -r requirements.txt
CMD ["python", "train.py"]
